'use strict';
const { getOperation } = require('../components/utils');
const { getCachedLookups } = require('../components/lookup');
const { ROLES } = require('./constants');
const log = require('../components/logger');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

async function getIsSoftLaunchContact(contactId) {
  if (!isUuid(contactId)) return false;
  try {
    const response = await getOperation(`contacts(${contactId})?$select=contactid&$expand=ccof_contact_ofm_portal_role($select=ofm_portal_role_number;$filter=statecode eq 0)`);
    return (response?.ccof_contact_ofm_portal_role ?? []).some((role) => String(role?.ofm_portal_role_number) === ROLES.SOFT_LAUNCH);
  } catch (e) {
    log.error(`Soft Launch: unable to read ccof_contact_ofm_portal_role for contact ${contactId}; treating as not Soft Launch`, e);
    return false;
  }
}

function isSoftLaunchUser(user) {
  return user?.isSoftLaunch === true;
}

async function getProgramYearAccess(user) {
  const unrestricted = { restricted: false, canAccessId: () => true };
  if (isSoftLaunchUser(user)) return unrestricted;
  const list = (await getCachedLookups())?.programYear?.list;
  if (!Array.isArray(list)) throw new Error('Soft Launch: program year lookups are unavailable');
  const blockedIds = new Set(list.filter((year) => year?.isPreRelease === true).map((year) => year.programYearId?.toLowerCase()));
  if (blockedIds.size === 0) return unrestricted;
  return { restricted: true, canAccessId: (programYearId) => isUuid(programYearId) && !blockedIds.has(programYearId.toLowerCase()) };
}

async function filterByProgramYearAccess(user, items, getProgramYearId) {
  if (!Array.isArray(items)) return items;
  const access = await getProgramYearAccess(user);
  return access.restricted ? items.filter((item) => access.canAccessId(getProgramYearId(item))) : items;
}

async function getRecordProgramYearId({ entitySet, id, field = '_ccof_programyear_value' }) {
  if (!isUuid(id)) return undefined;
  try {
    return (await getOperation(`${entitySet}(${id})?$select=${field}`))?.[field];
  } catch (e) {
    // getOperation reports every failure as a 500, so "not found" can't be told apart from other errors.
    log.error(`Soft Launch: unable to read the program year of ${entitySet}(${id}); denying access`, e);
    return undefined;
  }
}

async function canAccessProgramYear(user, programYearIdOrRecord) {
  const access = await getProgramYearAccess(user);
  if (!access.restricted) return true;
  const programYearId = programYearIdOrRecord?.entitySet ? await getRecordProgramYearId(programYearIdOrRecord) : programYearIdOrRecord;
  return access.canAccessId(programYearId);
}

module.exports = {
  canAccessProgramYear,
  filterByProgramYearAccess,
  getIsSoftLaunchContact,
  getProgramYearAccess,
  isSoftLaunchUser,
  isUuid,
};
