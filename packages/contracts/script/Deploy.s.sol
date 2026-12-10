// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {InvoiceManager} from "../src/InvoiceManager.sol";
import {MockUSD} from "../test/mocks/MockUSD.sol";

/// @notice Deploys InvoiceManager. Set TOKEN_ADDRESS to use an existing token (e.g. tUSD8 on
///         Aevum); leave it unset on a local anvil chain to deploy MockUSD and fund MINT_TO.
contract Deploy is Script {
    function run() external {
        address token = vm.envOr("TOKEN_ADDRESS", address(0));
        vm.startBroadcast();
        if (token == address(0)) {
            MockUSD usd = new MockUSD();
            address mintTo = vm.envOr("MINT_TO", msg.sender);
            usd.mint(mintTo, 1_000_000e6);
            token = address(usd);
            console2.log("MockUSD:", token);
        }
        InvoiceManager manager = new InvoiceManager(token);
        vm.stopBroadcast();
        console2.log("InvoiceManager:", address(manager));
    }
}
