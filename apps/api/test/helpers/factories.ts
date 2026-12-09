import { en, Faker } from "@faker-js/faker";

/**
 * Seeded factories (ADR-016): deterministic by default so failures reproduce.
 * Override the seed with TEST_SEED to explore.
 */
export function createFactories(seed = Number(process.env.TEST_SEED ?? 1)) {
  const faker = new Faker({ locale: [en] });
  faker.seed(seed);
  let n = 0;
  return {
    signUp() {
      n += 1;
      return {
        name: faker.person.fullName(),
        // Reserved TLD; never routes to a real mailbox.
        email: `user${n}.${faker.string.alphanumeric(6).toLowerCase()}@example.test`,
        password: faker.internet.password({ length: 16 }),
      };
    },
  };
}
