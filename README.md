# hello

A minimal SQLite visit counter, started as a fresh P2 S0 database. It does not
read the legacy volume. GET / increments the counter; GET /healthz and
GET /version do not write. The platform injects K12_COMMIT at runtime.

Local checks (Node 22 with built-in SQLite; no port is opened):
`node --experimental-sqlite --test test_hello.cjs`
