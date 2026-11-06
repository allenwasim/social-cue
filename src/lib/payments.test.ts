import { labelPayment, paymentSplit } from './payments';

test('paymentSplit routes pure methods to a single bucket', () => {
  expect(paymentSplit({ payment: 'cash', amount: 100 })).toEqual({ cash: 100, card: 0, online: 0 });
  expect(paymentSplit({ payment: 'card', amount: 100 })).toEqual({ cash: 0, card: 0, online: 100 });
  expect(paymentSplit({ payment: 'online', amount: 100 })).toEqual({
    cash: 0,
    card: 0,
    online: 100,
  });
});

test('paymentSplit uses the stored split for mixed payments', () => {
  expect(paymentSplit({ payment: 'mixed', amount: 100, cashAmount: 60, onlineAmount: 40 })).toEqual(
    {
      cash: 60,
      card: 0,
      online: 40,
    },
  );
});

test('paymentSplit fills the missing half so parts always sum to amount', () => {
  expect(paymentSplit({ payment: 'mixed', amount: 100, cashAmount: 70 })).toEqual({
    cash: 70,
    card: 0,
    online: 30,
  });
  expect(paymentSplit({ payment: 'mixed', amount: 100, onlineAmount: 25 })).toEqual({
    cash: 75,
    card: 0,
    online: 25,
  });
});

test('labelPayment covers every method', () => {
  expect(labelPayment('cash')).toBe('Cash');
  expect(labelPayment('card')).toBe('Online');
  expect(labelPayment('online')).toBe('Online');
  expect(labelPayment('mixed')).toBe('Mixed');
});
