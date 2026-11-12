import assert from 'node:assert/strict';

process.env.SKIP_DB = 'true';

const connection = (await import('../src/config/connectDB.js')).default;
const userControllerModule = await import('../src/controllers/userController.js');
const userController = userControllerModule.default;
const homeController = (await import('../src/controllers/homeController.js')).default;

const phone = '8972182034';
const auth = 'wallet-accounting-verification-token';
const depositedAmount = 2000;

const invoke = async (handler, request) => {
    const result = { statusCode: 200, body: null };
    const response = {
        status(code) {
            result.statusCode = code;
            return this;
        },
        json(body) {
            result.body = body;
            return body;
        },
    };
    await handler(request, response);
    assert.equal(result.statusCode, 200);
    return result.body;
};

const getUser = async () => {
    const [rows] = await connection.query('SELECT * FROM users WHERE phone = ?', [phone]);
    assert.equal(rows.length, 1);
    return rows[0];
};

await connection.execute(
    'UPDATE users SET money = ?, total_money = ?, token = ? WHERE phone = ?',
    [depositedAmount, depositedAmount, auth, phone]
);

assert.equal(Number((await getUser()).money), depositedAmount, 'Approved deposit was not credited exactly once');

const purchase = await invoke(userController.createFixedDeposit, {
    cookies: { auth },
    body: { amount: depositedAmount, tenureDays: 90 },
});
assert.equal(purchase.status, true, purchase.message);
assert.equal(Number((await getUser()).money), 0, 'Staking principal was not deducted exactly once');
assert.equal(purchase.data.history.length, 1);
assert.equal(purchase.data.lockedAmount, depositedAmount);
assert.equal(purchase.data.history[0].amount, depositedAmount);
assert.equal(purchase.data.history[0].status, 'active');

const account = await invoke(userController.userInfo, { cookies: { auth } });
assert.equal(account.status, true);
assert.equal(Number(account.data.money_user), 0, 'Spendable balance incorrectly includes locked Staking principal');
assert.equal(Number(account.fixedDeposit.lockedAmount), depositedAmount, 'Locked principal is missing from the Staking summary');

const transactionHistory = await invoke(homeController.getSalaryRecord, { cookies: { auth } });
assert.equal(transactionHistory.status, true);
const stakingDebits = transactionHistory.rows.filter((row) => row.title === 'Copy Gaming Transfer In');
assert.equal(stakingDebits.length, 1, 'Staking debit was duplicated in transaction history');
assert.equal(Number(stakingDebits[0].amount), depositedAmount);
assert.equal(stakingDebits[0].direction, 'debit');
assert.equal(
    transactionHistory.rows.some((row) => row.title?.startsWith('Level ') && row.direction === 'credit'),
    false,
    'Buyer incorrectly received commission from their own Staking purchase'
);

const [deposits] = await connection.query('SELECT * FROM fixed_deposits WHERE phone = ?', [phone]);
assert.equal(deposits.length, 1, 'Staking purchase created more than one principal record');
const [buyerReferralCredits] = await connection.query('SELECT * FROM referral_level_income WHERE to_phone = ?', [phone]);
assert.equal(buyerReferralCredits.length, 0, 'Buyer was incorrectly added as their own referral recipient');

const repeatedPurchase = await invoke(userController.createFixedDeposit, {
    cookies: { auth },
    body: { amount: depositedAmount, tenureDays: 90 },
});
assert.equal(repeatedPurchase.status, false, 'A second purchase succeeded without available balance');
assert.equal(Number((await getUser()).money), 0);
assert.equal((await connection.query('SELECT * FROM fixed_deposits WHERE phone = ?', [phone]))[0].length, 1);

console.log('Wallet accounting verification passed.');
console.log('Verified: deposit 2000 -> available 2000; Staking 2000 -> available 0 + locked 2000; one debit record; no self-commission; no duplicate purchase.');
