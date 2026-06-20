'use strict';

const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM users WHERE username = 'admin' LIMIT 1`
    );
    if (existing.length > 0) return;

    const passwordHash = await bcrypt.hash('admin123', 10);
    const [users] = await queryInterface.sequelize.query(
      `INSERT INTO users (username, password_hash, display_name, email, created_at, updated_at)
       VALUES ('admin', :passwordHash, 'مدیر', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id`,
      { replacements: { passwordHash } }
    );
    const userId = users[0].id;

    const [adminRole] = await queryInterface.sequelize.query(
      `SELECT id FROM roles WHERE name = 'admin' LIMIT 1`
    );
    if (adminRole.length > 0) {
      await queryInterface.bulkInsert('user_roles', [
        {
          user_id: userId,
          role_id: adminRole[0].id,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('user_roles', {});
    await queryInterface.bulkDelete('users', { username: 'admin' });
  },
};
