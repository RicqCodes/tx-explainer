export const CASES = {
  swap: '0x09284f4b7da3d455cae066363dbc60bccffe3853f6c1273e9a2036ed9611c9d3',
  revert: '0x41b603458147ae9041478e0a77a392bdf94b251811b5bcf6d4b3dab94928c66a',
  liquidation: '0xb4dd9d5d6dbd74effa3cfe340d031d2d32284483efc72ba151ff58eb74bf0b6a',
  exploit: '0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d',
} as const;

export type CaseName = keyof typeof CASES;
