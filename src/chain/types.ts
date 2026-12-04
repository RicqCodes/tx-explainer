export type Hex = `0x${string}`;

export type RpcLog = { address: Hex; topics: Hex[]; data: Hex; logIndex: Hex };

export type RpcTx = { hash: Hex; from: Hex; to: Hex | null; value: Hex; input: Hex; blockNumber: Hex | null; gas: Hex };

export type RpcReceipt = {
  status: Hex;
  blockNumber: Hex;
  gasUsed: Hex;
  effectiveGasPrice: Hex;
  contractAddress: Hex | null;
  blobGasUsed?: Hex;
  blobGasPrice?: Hex;
  logs: RpcLog[];
};

export type RpcBlock = { timestamp: Hex; number: Hex; miner: Hex };
