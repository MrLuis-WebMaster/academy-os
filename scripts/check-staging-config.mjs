#!/usr/bin/env node
/**
 * Offline validation of staging configuration. Never prints secret values.
 * Usage: node scripts/check-staging-config.mjs [path-to-env-file]
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function parseEnv(source) {
  const values = {};
  for (const [index, raw] of source.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!match) throw new Error(`Invalid env syntax at line ${index + 1}`);
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (Object.hasOwn(values, match[1])) throw new Error(`Duplicate key ${match[1]}`);
    values[match[1]] = value;
  }
  return values;
}

export function validateStagingConfig(env) {
  const errors = [];
  const required = ['STAGING_DOMAIN', 'STAGING_DB_PASSWORD', 'STAGING_DATABASE_URL', 'BETTER_AUTH_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
  for (const key of required) {
    const value = env[key]?.trim();
    if (!value || /REPLACE_WITH|CHANGE_ME|YOUR_|example\.com|example\.invalid|placeholder/i.test(value)) {
      errors.push(`${key}: missing or example value`);
    }
  }
  const domain = env.STAGING_DOMAIN || '';
  if (!/^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(domain) || /localhost|\.local$|\.invalid$|\.test$/.test(domain)) {
    errors.push('STAGING_DOMAIN: expected a real hostname without scheme or path');
  }
  if ((env.BETTER_AUTH_SECRET || '').length < 32 || /^(.)\1{31,}$/.test(env.BETTER_AUTH_SECRET || '')) {
    errors.push('BETTER_AUTH_SECRET: provide at least 32 unpredictable characters');
  }
  if ((env.STAGING_DB_PASSWORD || '').length < 16) {
    errors.push('STAGING_DB_PASSWORD: use at least 16 characters');
  }
  try {
    const url = new URL(env.STAGING_DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== 'postgres' ||
        url.username !== 'academy' || url.pathname !== '/academy_os') {
      errors.push('STAGING_DATABASE_URL: expected postgres service, academy user and academy_os database');
    }
    if (decodeURIComponent(url.password) !== env.STAGING_DB_PASSWORD) {
      errors.push('STAGING_DATABASE_URL: password differs from STAGING_DB_PASSWORD');
    }
  } catch {
    errors.push('STAGING_DATABASE_URL: invalid URL');
  }
  if (env.ACADEMY_AI_ENABLED === 'true' && !env.OPENAI_API_KEY?.trim()) {
    errors.push('OPENAI_API_KEY: required when academy AI is enabled');
  }
  if (env.ACADEMY_AI_ENABLED && !['true', 'false'].includes(env.ACADEMY_AI_ENABLED)) {
    errors.push('ACADEMY_AI_ENABLED: must be true or false');
  }
  if (env.GOOGLE_CALENDAR_ENABLED && !['true', 'false'].includes(env.GOOGLE_CALENDAR_ENABLED)) {
    errors.push('GOOGLE_CALENDAR_ENABLED: must be true or false');
  }
  if (env.GOOGLE_CALENDAR_ENABLED === 'true') {
    for (const key of ['GOOGLE_INTEGRATIONS_CLIENT_ID', 'GOOGLE_INTEGRATIONS_CLIENT_SECRET']) {
      if (!env[key]?.trim() || /REPLACE_WITH|CHANGE_ME|YOUR_|placeholder/i.test(env[key])) errors.push(key + ': required when Google Calendar is enabled');
    }
    if (!/^[a-fA-F0-9]{64}$/.test(env.INTEGRATION_ENCRYPTION_KEY || '') || /^(.)\1{63}$/.test(env.INTEGRATION_ENCRYPTION_KEY || '')) {
      errors.push('INTEGRATION_ENCRYPTION_KEY: provide 32 random bytes in hexadecimal');
    }
  }
  if (env.GOOGLE_CALENDAR_SYNC_WORKER_ENABLED && !['true', 'false'].includes(env.GOOGLE_CALENDAR_SYNC_WORKER_ENABLED)) {
    errors.push('GOOGLE_CALENDAR_SYNC_WORKER_ENABLED: must be true or false');
  }
  if (env.GOOGLE_CALENDAR_SYNC_WORKER_ENABLED === 'true' && env.GOOGLE_CALENDAR_ENABLED !== 'true') {
    errors.push('GOOGLE_CALENDAR_SYNC_WORKER_ENABLED: requires GOOGLE_CALENDAR_ENABLED=true');
  }
  if (env.ACADEMY_PRIVATE_FILES_ENABLED && !['true', 'false'].includes(env.ACADEMY_PRIVATE_FILES_ENABLED)) {
    errors.push('ACADEMY_PRIVATE_FILES_ENABLED: must be true or false');
  }
  if (env.ACADEMY_PACKAGE_ORDERS_ENABLED && !['true', 'false'].includes(env.ACADEMY_PACKAGE_ORDERS_ENABLED)) {
    errors.push('ACADEMY_PACKAGE_ORDERS_ENABLED: must be true or false');
  }
  if (env.ACADEMY_SAAS_QUOTAS_ENABLED && !['true', 'false'].includes(env.ACADEMY_SAAS_QUOTAS_ENABLED)) {
    errors.push('ACADEMY_SAAS_QUOTAS_ENABLED: must be true or false');
  }
  for (const key of ['ACADEMY_WOMPI_ENABLED','ACADEMY_WOMPI_LIVE_ENABLED']) {
    if (env[key] && !['true','false'].includes(env[key])) errors.push(key+': must be true or false');
  }
  if (env.ACADEMY_WOMPI_ENABLED==='true') {
    const mode=env.ACADEMY_WOMPI_ENVIRONMENT||'test';
    if (!['test','prod'].includes(mode)) errors.push('ACADEMY_WOMPI_ENVIRONMENT: expected test or prod');
    if (env.ACADEMY_PACKAGE_ORDERS_ENABLED!=='true') errors.push('ACADEMY_WOMPI_ENABLED: requires package orders');
    if (!env.ACADEMY_WOMPI_WORKSPACE_ID?.trim()) errors.push('ACADEMY_WOMPI_WORKSPACE_ID: pilot academy required');
    for (const [key,prefix] of [['PUBLIC_KEY','pub_'+mode+'_'],['PRIVATE_KEY','prv_'+mode+'_'],['INTEGRITY_KEY',mode+'_integrity_'],['EVENTS_KEY',mode+'_events_']]) {
      if (!env['ACADEMY_WOMPI_'+key]?.startsWith(prefix)) errors.push('ACADEMY_WOMPI_'+key+': missing or wrong environment');
    }
    if (mode==='prod' && (env.ACADEMY_WOMPI_LIVE_ENABLED!=='true'||!env.ACADEMY_WOMPI_ISSUER_ID?.trim())) errors.push('ACADEMY_WOMPI_LIVE_ENABLED: production requires explicit activation and owner attribution');
  }
  if (env.ACADEMY_PAYMENT_RECONCILIATION_ENABLED && !['true','false'].includes(env.ACADEMY_PAYMENT_RECONCILIATION_ENABLED)) errors.push('ACADEMY_PAYMENT_RECONCILIATION_ENABLED: must be true or false');
  if (env.ACADEMY_PAYMENT_RECONCILIATION_ENABLED==='true' && env.ACADEMY_WOMPI_ENABLED!=='true' && env.ACADEMY_WORKSPACE_WOMPI_ENABLED!=='true') errors.push('ACADEMY_PAYMENT_RECONCILIATION_ENABLED: requires Wompi');
  if (env.ACADEMY_WORKSPACE_WOMPI_ENABLED && !['true','false'].includes(env.ACADEMY_WORKSPACE_WOMPI_ENABLED)) errors.push('ACADEMY_WORKSPACE_WOMPI_ENABLED: must be true or false');
  if (env.ACADEMY_WORKSPACE_WOMPI_ENABLED==='true') {
    if (env.ACADEMY_PACKAGE_ORDERS_ENABLED!=='true') errors.push('ACADEMY_WORKSPACE_WOMPI_ENABLED: requires package orders');
    if (!/^[a-fA-F0-9]{64}$/.test(env.ACADEMY_MERCHANT_ENCRYPTION_KEY||'')) errors.push('ACADEMY_MERCHANT_ENCRYPTION_KEY: requires 64 hex characters');
  }
  if (env.ACADEMY_PAYMENT_INBOX_ENABLED && !['true','false'].includes(env.ACADEMY_PAYMENT_INBOX_ENABLED)) errors.push('ACADEMY_PAYMENT_INBOX_ENABLED: must be true or false');
  if (env.ACADEMY_PAYMENT_INBOX_ENABLED==='true' && env.ACADEMY_PAYMENT_RECONCILIATION_ENABLED!=='true') errors.push('ACADEMY_PAYMENT_INBOX_ENABLED: requires the reconciliation worker');
  if (env.ACADEMY_SAAS_BILLING_ENABLED && !['true','false'].includes(env.ACADEMY_SAAS_BILLING_ENABLED)) errors.push('ACADEMY_SAAS_BILLING_ENABLED: must be true or false');
  if (env.ACADEMY_SAAS_BILLING_ENABLED==='true') {
    const keys=['ACADEMY_PRO_MONTHLY_COP','ACADEMY_PRO_YEARLY_COP','ACADEMY_ACADEMY_MONTHLY_COP','ACADEMY_ACADEMY_YEARLY_COP'];
    const valid=k=>/^\d{1,9}$/.test(env[k]||'')&&Number(env[k])>0&&Number(env[k])<=500000000;
    if (!keys.some(valid)) errors.push('SaaS billing requires at least one configured price');
    for(const k of keys)if(env[k]&&!valid(k))errors.push(k+': invalid positive integer COP price');
    if(!env.ACADEMY_PLATFORM_OPERATOR_IDS?.trim())errors.push('SaaS billing requires platform operators');
  }
  if (env.ACADEMY_EMAIL_NOTICES_ENABLED && !['true','false'].includes(env.ACADEMY_EMAIL_NOTICES_ENABLED)) errors.push('ACADEMY_EMAIL_NOTICES_ENABLED: must be true or false');
  if (env.ACADEMY_EMAIL_NOTICES_ENABLED==='true') {
    if(!/^[a-fA-F0-9]{64}$/.test(env.ACADEMY_EMAIL_SUPPRESSION_KEY||'')||/^0{64}$/.test(env.ACADEMY_EMAIL_SUPPRESSION_KEY||''))errors.push('ACADEMY_EMAIL_SUPPRESSION_KEY: stable 32-byte hex key required');
    if(!/^re_[A-Za-z0-9_-]+$/.test(env.RESEND_API_KEY||''))errors.push('RESEND_API_KEY: required for email worker');
    if(!env.ACADEMY_EMAIL_FROM?.trim()||/[\r\n]/.test(env.ACADEMY_EMAIL_FROM)||env.ACADEMY_EMAIL_FROM.length>254)errors.push('ACADEMY_EMAIL_FROM: verified sender required');
  }
  if(env.ACADEMY_EMAIL_FEEDBACK_ENABLED&&!['true','false'].includes(env.ACADEMY_EMAIL_FEEDBACK_ENABLED))errors.push('ACADEMY_EMAIL_FEEDBACK_ENABLED: must be true or false');
  if(env.ACADEMY_EMAIL_FEEDBACK_ENABLED==='true'){
    const secret=env.RESEND_WEBHOOK_SECRET||'';
    const encoded=secret.slice(6),decoded=Buffer.from(encoded,'base64');
    if(!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(secret)||decoded.length<24||decoded.toString('base64').replace(/=+$/,'')!==encoded.replace(/=+$/,''))errors.push('RESEND_WEBHOOK_SECRET: valid signing secret required');
  }
  if(env.ACADEMY_WOMPI_ENABLED==='true'&&env.ACADEMY_WOMPI_ENVIRONMENT==='prod'&&(env.ACADEMY_PAYMENT_INBOX_ENABLED!=='true'||env.ACADEMY_PAYMENT_RECONCILIATION_ENABLED!=='true'))errors.push('Live Wompi requires signed event inbox and reconciliation worker');
  if(env.ACADEMY_DRIVE_PICKER_ENABLED&&!['true','false'].includes(env.ACADEMY_DRIVE_PICKER_ENABLED))errors.push('ACADEMY_DRIVE_PICKER_ENABLED: must be true or false');
  if(env.ACADEMY_DRIVE_PICKER_ENABLED==='true'){
    if(env.ACADEMY_PRIVATE_FILES_ENABLED!=='true')errors.push('Google Drive Picker requires private files');
    if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_DRIVE_PICKER_CLIENT_ID||''))errors.push('GOOGLE_DRIVE_PICKER_CLIENT_ID: web client ID required');
    if(!/^AIza[A-Za-z0-9_-]{20,100}$/.test(env.GOOGLE_DRIVE_PICKER_API_KEY||''))errors.push('GOOGLE_DRIVE_PICKER_API_KEY: restricted browser API key required');
    if(!/^\d{5,30}$/.test(env.GOOGLE_DRIVE_PICKER_APP_ID||''))errors.push('GOOGLE_DRIVE_PICKER_APP_ID: Cloud project number required');
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2] || '.env.staging';
  try {
    const errors = validateStagingConfig(parseEnv(readFileSync(path, 'utf8')));
    if (errors.length) {
      console.error('Staging preflight failed:\n' + errors.map(error => '- ' + error).join('\n'));
      process.exitCode = 1;
    } else {
      console.info('Staging configuration passed offline structural checks. DNS, OAuth, TLS and secrets strength still require real validation.');
    }
  } catch (error) {
    console.error('Staging preflight failed:', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  }
}
