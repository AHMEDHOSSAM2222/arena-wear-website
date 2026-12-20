# Local checkout trial only

Do not deploy or merge this branch into production. The test order panel has no login and is for local use only. Use fictional names, addresses and phone numbers. The local data directory contains private order details and must stay out of Git.

Use a fresh checkout with Node 24, Bash, OpenSSL and a sibling arena-wear-backend checkout on fix/season-start-utc. Run npm ci in each. Create an empty, disposable MySQL 8.4 instance on 127.0.0.1 port 3312 with database arena_mobile_test and user trial restricted to this database. Do not use shop credentials or production files.

Export MYSQL_PASSWORD for this test user. Run bash trial/run.sh init once from the website root, then bash trial/run.sh to start. Open http://127.0.0.1:3110/ar/shop and /ar/trial. English pages use /en. The worker calls the backend order import service directly. It never sends the catalog back. Shipping is simulated at 60 EGP and available variants start with 20 test pieces. COD only. No delivery or payment provider is connected.
