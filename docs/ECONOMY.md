# Anchor Life: Money, Needs and Spending

Status: design only. Nothing here is built yet.

## 1. The currency

The game currency is shown as naira (₦) but it is in game coins. ₦1 in game is 1 coin. Coins work only inside the game and can never be turned back into real money.

| Background | Starting coins | How it is given |
|---|---|---|
| Nepo baby | 50,000 | Random |
| Regular student | 10,000 | Random |
| LAPO baby | 5,000 (suggested, to confirm; first idea was 10,000) | Random |

The server picks the background once, when the account is created. It cannot be rerolled.

## 2. Buying coins with real money

| Price | Coins |
|---|---|
| ₦250 | 5,000 |
| ₦500 | 11,000 |
| ₦1,000 | 23,000 |
| ₦2,000 | 48,000 |
| ₦5,000 | 125,000 |
| ₦10,000 | 260,000 |

Rules:

1. A student can only buy coins at the in game bank or ATM.
2. The game never takes money by itself. No automatic charges and no saved cards. The student confirms every payment on Paystack.
3. Coins are added only after our server verifies the payment with Paystack.
4. One payment reference can add coins once only.

## 3. Cash and bank account

Each student has a bank balance and cash in hand. They can withdraw cash at the bank or ATM and send money to another student. Bought coins land in the bank balance.

## 4. Types of coin

The server records where every coin came from.

| Type | Source | Can be sent | Can be bet |
|---|---|---|---|
| Free | Starting money | No | No |
| Earned | Tasks and jobs | Yes | Yes |
| Bought | Real money | Yes | No |

A coin keeps its type after it is sent. Spending uses free coins first, then earned, then bought.

## 5. Hunger, thirst and tiredness

Each student has three bars from 0 to 100. Food fills hunger, drinks fill thirst, rest fills energy. Suggested start: hunger drops fully in 40 minutes of play, thirst in 30, energy in 60. A low bar slows the student. Nobody dies or loses saved progress.

## 6. Food and drink

Sold at the cafeteria and at Back of Fac. Only the jollof rice price was given. The rest are estimates to check against real campus prices.

| Item | Coins |
|---|---|
| Jollof rice, one spoon | 250 |
| White rice, one spoon | 200 |
| Beans, one spoon | 200 |
| Swallow, one wrap | 200 |
| Plantain | 200 |
| Egg | 300 |
| Meat | 500 |
| Chicken | 1,500 |
| Meat pie | 500 |
| Bread | 400 |
| Biscuits | 200 |
| Sachet water | 50 |
| Bottled water | 250 |
| Soft drink | 500 |

A normal meal (two spoons of jollof, meat and water) costs 1,050 coins.

Prices are kept on the server so they can change without editing the game files.

## 7. Earning

| Task | Coins |
|---|---|
| Help a shop arrange goods | 500 |
| Deliver food across campus | 700 |
| Work at the printing place | 1,000 |

Rewards are suggestions. Each task has a daily limit, and the server checks it was really done.

## 8. Bribing security

When a guard catches a student, the student can offer a bribe of 20,000 coins or accept the punishment. Guards only catch drugs, smoking, immoral acts and improper dressing. Guard catching comes after dress customization.

## 9. Betting

Betting uses in game coins only. No real money is paid out. There is no fixed list: students choose what to bet on, for example "I bet I can jump onto that place."

1. One student writes the bet, picks the other student and names the stake.
2. The other student accepts or declines. Nothing moves before they accept.
3. The server holds both stakes until the bet ends.
4. If the game can see the result, such as a jump or a basketball shot, the server picks the winner. Otherwise both students confirm who won.
5. If they disagree, leave the game or run out of time, both get their coins back.

Only earned coins can be bet, with a daily limit.

## 10. Security rules

1. Balances, prices and rewards live on the server. The browser only displays them.
2. Every movement of money is written to a transaction record.
3. A balance can never go below zero, including when two requests arrive together.
4. The Paystack secret key stays in environment variables and never goes to GitHub.

## 11. Build order

1. Accounts
2. Wallet and transaction record
3. Food, drink and the three bars
4. Sending money and tasks
5. Paystack in test mode, then webhook, then live keys
6. Bribes, after dress customization
7. Betting

## 12. Rules for anyone writing the code

Django and plain JavaScript, no React. Function based views. Code should read like a professional developer wrote it: simple, structured, well placed, with no padding. Do not rename existing functions or variables. Do only what was asked and touch nothing else. The game must run after every push.

## 13. Open questions

1. What happens when a student refuses or cannot pay the bribe?
2. Is cash in hand ever lost or stolen?
3. Should the in game bank use a made up name instead of a real bank's?
