// Generated from packages/contracts/src/InvoiceManager.sol by `nx run contracts:gen-abi`. Do not edit.

export const invoiceManagerAbi = [
  {
    "inputs": [
      {
        "name": "token_",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "BadInput",
    "type": "error"
  },
  {
    "inputs": [
      {
        "name": "remaining",
        "type": "uint256"
      }
    ],
    "name": "MaxExceeded",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotFound",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotIssuer",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotOpen",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "NotPayer",
    "type": "error"
  },
  {
    "inputs": [
      {
        "name": "remaining",
        "type": "uint256"
      }
    ],
    "name": "Overpay",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "Reentrancy",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "SelfPay",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "TransferFailed",
    "type": "error"
  },
  {
    "inputs": [],
    "name": "ZeroAmount",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "name": "issuer",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "amountPaid",
        "type": "uint256"
      }
    ],
    "name": "InvoiceCancelled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "name": "issuer",
        "type": "address"
      },
      {
        "indexed": true,
        "name": "payer",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "dueDate",
        "type": "uint64"
      },
      {
        "indexed": false,
        "name": "lateFeeBps",
        "type": "uint16"
      },
      {
        "indexed": false,
        "name": "metadataHash",
        "type": "bytes32"
      },
      {
        "indexed": false,
        "name": "uri",
        "type": "string"
      }
    ],
    "name": "InvoiceCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "name": "payer",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "totalPaid",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "lateFee",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "paidAt",
        "type": "uint64"
      }
    ],
    "name": "InvoicePaid",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "id",
        "type": "uint256"
      },
      {
        "indexed": true,
        "name": "payer",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "totalPaid",
        "type": "uint256"
      },
      {
        "indexed": false,
        "name": "remaining",
        "type": "uint256"
      }
    ],
    "name": "PaymentReceived",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MAX_LATE_FEE_BPS",
    "outputs": [
      {
        "name": "",
        "type": "uint16"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "amountDue",
    "outputs": [
      {
        "name": "owed",
        "type": "uint256"
      },
      {
        "name": "remaining",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "cancelInvoice",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "payer",
        "type": "address"
      },
      {
        "name": "amount",
        "type": "uint256"
      },
      {
        "name": "dueDate",
        "type": "uint64"
      },
      {
        "name": "lateFeeBps",
        "type": "uint16"
      },
      {
        "name": "metadataHash",
        "type": "bytes32"
      },
      {
        "name": "uri",
        "type": "string"
      }
    ],
    "name": "createInvoice",
    "outputs": [
      {
        "name": "id",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "name": "invoices",
    "outputs": [
      {
        "name": "issuer",
        "type": "address"
      },
      {
        "name": "payer",
        "type": "address"
      },
      {
        "name": "amount",
        "type": "uint256"
      },
      {
        "name": "amountPaid",
        "type": "uint256"
      },
      {
        "name": "dueDate",
        "type": "uint64"
      },
      {
        "name": "paidAt",
        "type": "uint64"
      },
      {
        "name": "lateFeeBps",
        "type": "uint16"
      },
      {
        "name": "stored",
        "type": "uint8"
      },
      {
        "name": "metadataHash",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "nextId",
    "outputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "id",
        "type": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "pay",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "id",
        "type": "uint256"
      },
      {
        "name": "maxAmount",
        "type": "uint256"
      }
    ],
    "name": "payInFull",
    "outputs": [
      {
        "name": "paid",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "name": "id",
        "type": "uint256"
      }
    ],
    "name": "statusOf",
    "outputs": [
      {
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "token",
    "outputs": [
      {
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;
