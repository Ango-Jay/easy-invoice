// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

/// @title InvoiceManager
/// @notice Non-custodial invoicing. Payments go straight from payer to issuer; this contract
///         only tracks state and emits receipts. It never holds funds.
/// @dev Status lifecycle: Issued -> PartiallyPaid -> Paid, with Overdue derived from dueDate,
///      and Cancelled if the issuer voids an invoice that has not been fully paid.
contract InvoiceManager {
    enum Stored {
        Open,
        Paid,
        Cancelled
    }

    enum Status {
        Issued,
        PartiallyPaid,
        Overdue,
        Paid,
        Cancelled
    }

    struct Invoice {
        address issuer;
        address payer; // address(0) = anyone except the issuer may pay
        uint256 amount; // principal, token base units
        uint256 amountPaid;
        uint64 dueDate; // unix seconds
        uint64 paidAt;
        uint16 lateFeeBps; // one-time fee applied once overdue, in basis points of amount
        Stored stored;
        bytes32 metadataHash; // keccak256 of the canonical off-chain invoice document
    }

    /// @notice 20% cap protects payers from abusive late fees.
    uint16 public constant MAX_LATE_FEE_BPS = 2000;
    uint256 private constant BPS_DENOMINATOR = 10_000;

    address public immutable token;
    uint256 public nextId = 1;
    mapping(uint256 => Invoice) public invoices;

    uint256 private _lock = 1;

    event InvoiceCreated(
        uint256 indexed id,
        address indexed issuer,
        address indexed payer,
        uint256 amount,
        uint64 dueDate,
        uint16 lateFeeBps,
        bytes32 metadataHash,
        string uri
    );
    event PaymentReceived(
        uint256 indexed id, address indexed payer, uint256 amount, uint256 totalPaid, uint256 remaining
    );
    /// @notice The on-chain receipt, emitted once when an invoice is fully settled.
    event InvoicePaid(uint256 indexed id, address indexed payer, uint256 totalPaid, uint256 lateFee, uint64 paidAt);
    event InvoiceCancelled(uint256 indexed id, address indexed issuer, uint256 amountPaid);

    error NotFound();
    error NotIssuer();
    error NotPayer();
    error NotOpen();
    error SelfPay();
    error BadInput();
    error ZeroAmount();
    error Overpay(uint256 remaining);
    error MaxExceeded(uint256 remaining);
    error TransferFailed();
    error Reentrancy();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address token_) {
        if (token_ == address(0) || token_.code.length == 0) revert BadInput();
        token = token_;
    }

    function createInvoice(
        address payer,
        uint256 amount,
        uint64 dueDate,
        uint16 lateFeeBps,
        bytes32 metadataHash,
        string calldata uri
    ) external returns (uint256 id) {
        if (
            amount == 0 || dueDate <= block.timestamp || lateFeeBps > MAX_LATE_FEE_BPS
                || metadataHash == bytes32(0) || payer == msg.sender
        ) revert BadInput();

        id = nextId++;
        invoices[id] = Invoice({
            issuer: msg.sender,
            payer: payer,
            amount: amount,
            amountPaid: 0,
            dueDate: dueDate,
            paidAt: 0,
            lateFeeBps: lateFeeBps,
            stored: Stored.Open,
            metadataHash: metadataHash
        });
        emit InvoiceCreated(id, msg.sender, payer, amount, dueDate, lateFeeBps, metadataHash, uri);
    }

    /// @notice Total owed right now (principal + late fee if overdue) and what is still unpaid.
    function amountDue(uint256 id) external view returns (uint256 owed, uint256 remaining) {
        return _due(_get(id));
    }

    function statusOf(uint256 id) external view returns (Status) {
        Invoice storage inv = _get(id);
        if (inv.stored == Stored.Cancelled) return Status.Cancelled;
        if (inv.stored == Stored.Paid) return Status.Paid;
        if (block.timestamp > inv.dueDate) return Status.Overdue;
        return inv.amountPaid > 0 ? Status.PartiallyPaid : Status.Issued;
    }

    /// @notice Pay part or all of an invoice. The payer must first approve this contract for `amount`.
    function pay(uint256 id, uint256 amount) external nonReentrant {
        Invoice storage inv = _get(id);
        _checkPayable(inv);
        _settle(id, inv, amount);
    }

    /// @notice Settle whatever is owed at execution time, including a late fee that became due
    ///         after the payer signed. Reverts if that exceeds `maxAmount`.
    function payInFull(uint256 id, uint256 maxAmount) external nonReentrant returns (uint256 paid) {
        Invoice storage inv = _get(id);
        _checkPayable(inv);
        (, uint256 remaining) = _due(inv);
        if (remaining > maxAmount) revert MaxExceeded(remaining);
        _settle(id, inv, remaining);
        return remaining;
    }

    /// @notice Issuer can void an unsettled invoice. Payments already made are not clawed back.
    function cancelInvoice(uint256 id) external {
        Invoice storage inv = _get(id);
        if (inv.issuer != msg.sender) revert NotIssuer();
        if (inv.stored != Stored.Open) revert NotOpen();
        inv.stored = Stored.Cancelled;
        emit InvoiceCancelled(id, msg.sender, inv.amountPaid);
    }

    function _get(uint256 id) private view returns (Invoice storage inv) {
        inv = invoices[id];
        if (inv.issuer == address(0)) revert NotFound();
    }

    function _due(Invoice storage inv) private view returns (uint256 owed, uint256 remaining) {
        owed = inv.amount;
        if (block.timestamp > inv.dueDate) owed += (inv.amount * inv.lateFeeBps) / BPS_DENOMINATOR;
        remaining = owed > inv.amountPaid ? owed - inv.amountPaid : 0;
    }

    function _checkPayable(Invoice storage inv) private view {
        if (inv.stored != Stored.Open) revert NotOpen();
        // An issuer paying themselves moves no money but would emit a receipt: forbid it.
        if (msg.sender == inv.issuer) revert SelfPay();
        if (inv.payer != address(0) && inv.payer != msg.sender) revert NotPayer();
    }

    function _settle(uint256 id, Invoice storage inv, uint256 amount) private {
        if (amount == 0) revert ZeroAmount();
        (, uint256 remaining) = _due(inv);
        if (amount > remaining) revert Overpay(remaining);

        // Effects and events first; the token call is the last thing that happens.
        inv.amountPaid += amount;
        remaining -= amount;
        emit PaymentReceived(id, msg.sender, amount, inv.amountPaid, remaining);
        if (remaining == 0) {
            inv.stored = Stored.Paid;
            inv.paidAt = uint64(block.timestamp);
            emit InvoicePaid(id, msg.sender, inv.amountPaid, inv.amountPaid - inv.amount, inv.paidAt);
        }

        _safeTransferFrom(msg.sender, inv.issuer, amount);
    }

    /// @dev Accepts tokens that return `true` and tokens that return nothing (USDT-style).
    function _safeTransferFrom(address from, address to, uint256 amount) private {
        (bool ok, bytes memory data) =
            token.call(abi.encodeCall(IERC20Minimal.transferFrom, (from, to, amount)));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }
}
