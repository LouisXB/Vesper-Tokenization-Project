// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

contract Bruno is ERC20, Ownable2Step {
    constructor() ERC20("Bruno", "LXB") Ownable(msg.sender) {}

    // Only the current owner can issue new LXB. Amounts are in base units.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    // Holders can destroy only their own LXB.
    function burn(uint256 amount) external {
        _burn(msg.sender, amount);
    }
}
