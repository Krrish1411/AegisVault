import { describe, it, expect } from 'vitest';
import { analyzeVaultHealth } from './securityAnalyzer';
import type { DecryptedVaultDomain, VaultItemEnvelope } from '@/domain/vault/types';
import { DEFAULT_VAULT_SETTINGS } from '@/domain/vault/types';

function createMockDomain(items: VaultItemEnvelope[]): DecryptedVaultDomain {
  return {
    metadata: {
      id: 'vault-sec-test',
      name: 'Security Test Vault',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      formatVersion: 1,
      cryptoProfile: 'aegis-v1',
    },
    settings: DEFAULT_VAULT_SETTINGS,
    items,
    folders: [],
    attachments: [],
    auditEvents: [],
  };
}

describe('securityAnalyzer Local Password Health Engine', () => {
  it('should compute 100% score for strong, unique, and recent secrets', () => {
    const domain = createMockDomain([
      {
        id: 'strong-1',
        type: 'login',
        title: 'GitHub Enterprise',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'octocat',
          password: 'K#9mX2$vL8!pQ4@zN5*wR7&y', // 24 chars, >120 bits entropy
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
      {
        id: 'strong-2',
        type: 'login',
        title: 'ProtonMail Secure',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'user@proton.me',
          password: 'V!8qW4#tZ2$mP9*kL5&sN3@b', // 24 chars, >120 bits entropy
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.overallScore).toBe(100);
    expect(report.securityRating).toBe('excellent');
    expect(report.weakCount).toBe(0);
    expect(report.reusedCount).toBe(0);
    expect(report.commonCount).toBe(0);
    expect(report.healthyLogins).toBe(2);
    expect(report.findings.length).toBe(0);
  });

  it('should detect weak passwords with low entropy or short length', () => {
    const domain = createMockDomain([
      {
        id: 'weak-1',
        type: 'login',
        title: 'Simple Forum',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'forumuser',
          password: 'abc', // 3 chars
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.weakCount).toBe(1);
    expect(report.overallScore).toBeLessThan(100);
    const weakFinding = report.findings.find((f) => f.vulnerability === 'weak');
    expect(weakFinding).toBeDefined();
    expect(weakFinding?.severity).toBe('high');
  });

  it('should detect common compromised dictionary passwords', () => {
    const domain = createMockDomain([
      {
        id: 'common-1',
        type: 'login',
        title: 'Legacy Account',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'admin',
          password: 'password123',
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.commonCount).toBe(1);
    const commonFinding = report.findings.find((f) => f.vulnerability === 'common');
    expect(commonFinding).toBeDefined();
    expect(commonFinding?.severity).toBe('critical');
  });

  it('should detect reused / duplicate passwords across accounts', () => {
    const sharedPassword = 'SharedSuperComplexPassword99!#';
    const domain = createMockDomain([
      {
        id: 'reused-1',
        type: 'login',
        title: 'Service Alpha',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: { username: 'alpha_user', password: sharedPassword },
      },
      {
        id: 'reused-2',
        type: 'login',
        title: 'Service Beta',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: { username: 'beta_user', password: sharedPassword },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.reusedCount).toBe(2);
    const reusedFindings = report.findings.filter((f) => f.vulnerability === 'reused');
    expect(reusedFindings.length).toBe(2);
    expect(reusedFindings[0]?.severity).toBe('critical');
  });

  it('should detect stale passwords older than 180 days', () => {
    const oldDate = new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString();
    const domain = createMockDomain([
      {
        id: 'old-1',
        type: 'login',
        title: 'Ancient Service',
        favorite: false,
        archived: false,
        tags: [],
        createdAt: oldDate,
        updatedAt: oldDate,
        payload: {
          username: 'ancient',
          password: 'VeryLongUniquePassword99!#@$',
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.oldCount).toBe(1);
    const oldFinding = report.findings.find((f) => f.vulnerability === 'old');
    expect(oldFinding).toBeDefined();
  });

  it('should detect expired passwords and passwords expiring soon', () => {
    const expiredDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
    const expiringSoonDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    const domain = createMockDomain([
      {
        id: 'expired-1',
        type: 'login',
        title: 'Corporate VPN',
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'corpuser',
          password: 'SuperStrongPassword2026!#@$',
          expiresAt: expiredDate,
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
      {
        id: 'expiring-1',
        type: 'login',
        title: 'Banking Portal',
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'bankuser',
          password: 'AnotherStrongPassword2026!#@$',
          expiresAt: expiringSoonDate,
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.expiredCount).toBe(1);
    expect(report.expiringSoonCount).toBe(1);

    const expiredFinding = report.findings.find((f) => f.vulnerability === 'expired');
    expect(expiredFinding).toBeDefined();
    expect(expiredFinding?.severity).toBe('critical');

    const expiringFinding = report.findings.find((f) => f.vulnerability === 'expiring_soon');
    expect(expiringFinding).toBeDefined();
    expect(expiringFinding?.severity).toBe('medium');
  });

  it('should detect weak banking credentials and cross-item password reuse', () => {
    const sharedPassword = 'SharedPassword123!@#';
    const domain = createMockDomain([
      {
        id: 'login-shared',
        type: 'login',
        title: 'Streaming Service',
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          username: 'streamer',
          password: sharedPassword,
          totpSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
      {
        id: 'bank-1',
        type: 'bank_account',
        title: 'HDFC Savings Account',
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          accountNumber: '1234567890',
          netBankingPassword: sharedPassword, // REUSED from streaming service!
          mpin: '1234', // WEAK 4-digit MPIN!
        },
      },
      {
        id: 'upi-1',
        type: 'upi_pin',
        title: 'Google Pay UPI',
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        payload: {
          pin: '0000', // WEAK and PREDICTABLE!
        },
      },
    ]);

    const report = analyzeVaultHealth(domain);
    expect(report.totalLogins).toBe(3);
    expect(report.reusedCount).toBeGreaterThanOrEqual(1);
    expect(report.weakCount).toBeGreaterThanOrEqual(1);

    // Finding for cross-account reuse between bank and login
    const reuseFinding = report.findings.find(
      (f) => f.vulnerability === 'reused' && f.itemId === 'bank-1'
    );
    expect(reuseFinding).toBeDefined();
    expect(reuseFinding?.description).toContain('Streaming Service');

    // Finding for weak MPIN
    const mpinFinding = report.findings.find(
      (f) => f.vulnerability === 'weak' && f.itemId === 'bank-1'
    );
    expect(mpinFinding).toBeDefined();
    expect(mpinFinding?.title).toContain('MPIN');
  });

  describe('score', () => {
    const login = (id: string, password: string, updatedAt = new Date().toISOString()): VaultItemEnvelope => ({
      id,
      type: 'login',
      title: id,
      favorite: false,
      archived: false,
      tags: [],
      createdAt: updatedAt,
      updatedAt,
      payload: { username: id, password, totpSecret: 'JBSWY3DPEHPK3PXP' },
    });
    const strong = (n: number) => login(`ok-${n}`, `K#9mX2$vL8!pQ4@z${n}N5*wR7&y`);

    it('follows the share of items at risk, not the raw count', () => {
      const few = analyzeVaultHealth(
        createMockDomain([...Array.from({ length: 95 }, (_, n) => strong(n)), ...['a', 'b', 'c', 'd', 'e'].map((x) => login(x, x))])
      );
      const many = analyzeVaultHealth(
        createMockDomain([...Array.from({ length: 5 }, (_, n) => strong(n)), ...['a', 'b', 'c', 'd', 'e'].map((x) => login(x, x))])
      );
      expect(few.overallScore).toBe(89);
      expect(many.overallScore).toBe(50);
      expect(few.atRiskLogins).toBe(5);
      expect(few.healthyLogins + few.atRiskLogins).toBe(few.totalLogins);
    });

    it('does not call an old PIN stale', () => {
      const old = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
      const pin = { ...login('atm', 'x', old), type: 'atm_pin', payload: { pin: '4826' } } as VaultItemEnvelope;
      expect(analyzeVaultHealth(createMockDomain([pin])).oldCount).toBe(0);
    });
  });
});
