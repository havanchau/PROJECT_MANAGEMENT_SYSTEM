import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialBootstrap1718928000000 implements MigrationInterface {
  public async up(_queryRunner: QueryRunner): Promise<void> {
    // Intentionally empty initial migration to validate the migration pipeline.
    void _queryRunner;
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // No-op because the bootstrap migration does not change schema.
    void _queryRunner;
  }
}
