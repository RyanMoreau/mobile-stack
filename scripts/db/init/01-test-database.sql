-- Separate database for integration tests (ADR-016: never hit production; isolate from dev data).
CREATE DATABASE app_test OWNER app;
