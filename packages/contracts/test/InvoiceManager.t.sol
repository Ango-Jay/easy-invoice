// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {InvoiceManager} from "../src/InvoiceManager.sol";
import {MockUSD} from "./mocks/MockUSD.sol";
import {NoReturnToken, FalseReturnToken} from "./mocks/NoReturnToken.sol";

contract InvoiceManagerTest is Test {
    InvoiceManager internal manager;
    MockUSD internal usd;

    address internal issuer = makeAddr("issuer");
    address internal payer = makeAddr("payer");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant DOC_HASH = keccak256("invoice-doc");
    uint256 internal constant AMOUNT = 500e6; // 500.000000
    uint16 internal constant FEE_BPS = 500; // 5%

    event PaymentReceived(uint256 indexed id, address indexed payer, uint256 amount, uint256 totalPaid, uint256 remaining);
    event InvoicePaid(uint256 indexed id, address indexed payer, uint256 totalPaid, uint256 lateFee, uint64 paidAt);

    function setUp() public {
        usd = new MockUSD();
        manager = new InvoiceManager(address(usd));
        usd.mint(payer, 10_000e6);
        usd.mint(stranger, 10_000e6);
        usd.mint(issuer, 10_000e6);
        vm.prank(payer);
        usd.approve(address(manager), type(uint256).max);
        vm.prank(stranger);
        usd.approve(address(manager), type(uint256).max);
        vm.prank(issuer);
        usd.approve(address(manager), type(uint256).max);
    }

    function _create(address lockedPayer) internal returns (uint256 id) {
        vm.prank(issuer);
        id = manager.createInvoice(lockedPayer, AMOUNT, uint64(block.timestamp + 7 days), FEE_BPS, DOC_HASH, "INV-1");
    }

    // ---------- create ----------

    function test_create_storesInvoice() public {
        uint256 id = _create(address(0));
        assertEq(id, 1);
        assertEq(manager.nextId(), 2);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Issued));
        (uint256 owed, uint256 remaining) = manager.amountDue(id);
        assertEq(owed, AMOUNT);
        assertEq(remaining, AMOUNT);
    }

    function test_create_rejectsBadInput() public {
        vm.startPrank(issuer);
        vm.expectRevert(InvoiceManager.BadInput.selector);
        manager.createInvoice(address(0), 0, uint64(block.timestamp + 1 days), 0, DOC_HASH, "");
        vm.expectRevert(InvoiceManager.BadInput.selector);
        manager.createInvoice(address(0), AMOUNT, uint64(block.timestamp), 0, DOC_HASH, "");
        vm.expectRevert(InvoiceManager.BadInput.selector);
        manager.createInvoice(address(0), AMOUNT, uint64(block.timestamp + 1 days), 2001, DOC_HASH, "");
        vm.expectRevert(InvoiceManager.BadInput.selector);
        manager.createInvoice(address(0), AMOUNT, uint64(block.timestamp + 1 days), 0, bytes32(0), "");
        vm.expectRevert(InvoiceManager.BadInput.selector);
        manager.createInvoice(issuer, AMOUNT, uint64(block.timestamp + 1 days), 0, DOC_HASH, "");
        vm.stopPrank();
    }

    function test_unknownInvoice_reverts() public {
        vm.expectRevert(InvoiceManager.NotFound.selector);
        manager.amountDue(42);
        vm.expectRevert(InvoiceManager.NotFound.selector);
        manager.statusOf(42);
        vm.expectRevert(InvoiceManager.NotFound.selector);
        manager.pay(42, 1);
    }

    // ---------- pay ----------

    function test_partialThenFullPayment() public {
        uint256 id = _create(address(0));

        vm.prank(payer);
        manager.pay(id, 200e6);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.PartiallyPaid));
        assertEq(usd.balanceOf(issuer), 10_000e6 + 200e6);

        vm.expectEmit(true, true, false, true);
        emit InvoicePaid(id, payer, AMOUNT, 0, uint64(block.timestamp));
        vm.prank(payer);
        manager.pay(id, 300e6);

        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Paid));
        assertEq(usd.balanceOf(address(manager)), 0, "contract never holds funds");
    }

    function test_overpay_reverts() public {
        uint256 id = _create(address(0));
        vm.prank(payer);
        vm.expectRevert(abi.encodeWithSelector(InvoiceManager.Overpay.selector, AMOUNT));
        manager.pay(id, AMOUNT + 1);
    }

    function test_zeroAmount_reverts() public {
        uint256 id = _create(address(0));
        vm.prank(payer);
        vm.expectRevert(InvoiceManager.ZeroAmount.selector);
        manager.pay(id, 0);
    }

    function test_selfPay_reverts() public {
        uint256 id = _create(address(0));
        vm.prank(issuer);
        vm.expectRevert(InvoiceManager.SelfPay.selector);
        manager.pay(id, AMOUNT);
        vm.prank(issuer);
        vm.expectRevert(InvoiceManager.SelfPay.selector);
        manager.payInFull(id, AMOUNT);
    }

    function test_payerLock() public {
        uint256 id = _create(payer);
        vm.prank(stranger);
        vm.expectRevert(InvoiceManager.NotPayer.selector);
        manager.pay(id, 1e6);
        vm.prank(payer);
        manager.pay(id, 1e6);
    }

    // ---------- late fee ----------

    function test_lateFee_appliesOnceOverdue() public {
        uint256 id = _create(address(0));
        vm.warp(block.timestamp + 8 days);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Overdue));
        (uint256 owed, uint256 remaining) = manager.amountDue(id);
        assertEq(owed, AMOUNT + 25e6);
        assertEq(remaining, AMOUNT + 25e6);

        vm.expectEmit(true, true, false, true);
        emit InvoicePaid(id, payer, AMOUNT + 25e6, 25e6, uint64(block.timestamp));
        vm.prank(payer);
        manager.pay(id, AMOUNT + 25e6);
    }

    function test_partialBeforeDue_thenOverdueOwesFee() public {
        uint256 id = _create(address(0));
        vm.prank(payer);
        manager.pay(id, 100e6);
        vm.warp(block.timestamp + 8 days);
        (, uint256 remaining) = manager.amountDue(id);
        assertEq(remaining, AMOUNT + 25e6 - 100e6);
    }

    // ---------- payInFull ----------

    function test_payInFull_settlesExactRemaining() public {
        uint256 id = _create(address(0));
        vm.prank(payer);
        manager.pay(id, 100e6);
        vm.prank(payer);
        uint256 paid = manager.payInFull(id, AMOUNT);
        assertEq(paid, 400e6);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Paid));
    }

    function test_payInFull_lateFeeRace_respectsMax() public {
        uint256 id = _create(address(0));
        // The payer signed while the invoice was not overdue; it became overdue before mining.
        vm.warp(block.timestamp + 8 days);
        vm.prank(payer);
        vm.expectRevert(abi.encodeWithSelector(InvoiceManager.MaxExceeded.selector, AMOUNT + 25e6));
        manager.payInFull(id, AMOUNT);
        // With headroom for the fee the same call settles the invoice instead of leaving a balance.
        vm.prank(payer);
        manager.payInFull(id, AMOUNT + 25e6);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Paid));
    }

    // ---------- cancel ----------

    function test_cancel() public {
        uint256 id = _create(address(0));
        vm.prank(stranger);
        vm.expectRevert(InvoiceManager.NotIssuer.selector);
        manager.cancelInvoice(id);

        vm.prank(issuer);
        manager.cancelInvoice(id);
        assertEq(uint8(manager.statusOf(id)), uint8(InvoiceManager.Status.Cancelled));

        vm.prank(payer);
        vm.expectRevert(InvoiceManager.NotOpen.selector);
        manager.pay(id, 1e6);

        vm.prank(issuer);
        vm.expectRevert(InvoiceManager.NotOpen.selector);
        manager.cancelInvoice(id);
    }

    function test_cannotPayPaidInvoice() public {
        uint256 id = _create(address(0));
        vm.prank(payer);
        manager.pay(id, AMOUNT);
        vm.prank(payer);
        vm.expectRevert(InvoiceManager.NotOpen.selector);
        manager.pay(id, 1);
    }

    // ---------- token handling ----------

    function test_noReturnToken_supported() public {
        NoReturnToken weird = new NoReturnToken();
        InvoiceManager m = new InvoiceManager(address(weird));
        weird.mint(payer, AMOUNT);
        vm.prank(payer);
        weird.approve(address(m), AMOUNT);
        vm.prank(issuer);
        uint256 id = m.createInvoice(address(0), AMOUNT, uint64(block.timestamp + 1 days), 0, DOC_HASH, "");
        vm.prank(payer);
        m.pay(id, AMOUNT);
        assertEq(weird.balanceOf(issuer), AMOUNT);
    }

    function test_falseReturnToken_reverts() public {
        FalseReturnToken bad = new FalseReturnToken();
        InvoiceManager m = new InvoiceManager(address(bad));
        vm.prank(issuer);
        uint256 id = m.createInvoice(address(0), AMOUNT, uint64(block.timestamp + 1 days), 0, DOC_HASH, "");
        vm.prank(payer);
        vm.expectRevert(InvoiceManager.TransferFailed.selector);
        m.pay(id, AMOUNT);
    }

    function test_constructor_rejectsNonContractToken() public {
        vm.expectRevert(InvoiceManager.BadInput.selector);
        new InvoiceManager(stranger);
    }

    function testFuzz_paymentsNeverExceedOwed(uint96 first, uint96 second) public {
        uint256 id = _create(address(0));
        uint256 a = bound(first, 1, AMOUNT);
        vm.prank(payer);
        manager.pay(id, a);
        (, uint256 remaining) = manager.amountDue(id);
        assertEq(remaining, AMOUNT - a);
        if (remaining == 0) return;
        uint256 b = bound(second, 1, remaining);
        vm.prank(payer);
        manager.pay(id, b);
        (, uint256 after_) = manager.amountDue(id);
        assertEq(after_, remaining - b);
    }
}
