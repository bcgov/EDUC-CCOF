'use strict';

jest.mock('../../src/components/utils', () => ({
  getOperation: jest.fn(),
  postOperation: jest.fn(),
  patchOperationWithObjectId: jest.fn(),
  getUserGuid: jest.fn(),
  buildFilterQuery: jest.fn(() => ''),
  getLabelFromValue: jest.fn(),
  getSessionUser: jest.fn((req) => req.session.passport.user),
  getUserName: jest.fn(() => 'provider'),
  isIdirUser: jest.fn(() => false),
  getHttpHeader: jest.fn(),
}));
jest.mock('axios');
jest.mock('../../src/components/logger', () => ({ info: jest.fn(), error: jest.fn(), verbose: jest.fn() }));
jest.mock('../../src/components/lookup', () => ({ getCachedLookups: jest.fn() }));

const axios = require('axios');
const { getOperation, postOperation, patchOperationWithObjectId } = require('../../src/components/utils');
const { getCachedLookups } = require('../../src/components/lookup');
const { canAccessProgramYear, filterByProgramYearAccess, getIsSoftLaunchContact } = require('../../src/util/softLaunch');
const { getFundingAgreement, getFundingAgreementPDF, getLatestFundingAgreementActionStatus, updateFundingAgreement } = require('../../src/components/fundingAgreement');
const { getUserInfo } = require('../../src/components/user');
const { renewCCOFApplication, submitApplication, updateApplication } = require('../../src/components/application');

const PY_NOT_IN_LIST = 'aaaaaaaa-0000-0000-0000-000000002024';
const PY_2026 = 'aaaaaaaa-0000-0000-0000-000000002026';
const PY_2027 = 'aaaaaaaa-0000-0000-0000-000000002027';
const FA_ID = 'dddddddd-0000-0000-0000-000000000001';
const APP_ID = 'bbbbbbbb-0000-0000-0000-000000000001';
const CONTACT_ID = 'f91f8a27-dac5-ee11-9079-000d3a09d699';

const softLaunchUser = { isSoftLaunch: true };
const standardUser = { isSoftLaunch: false };

const lookupsWith = (isPreRelease) => ({
  programYear: {
    list: [
      { programYearId: PY_2026, name: '2026-27 FY', isPreRelease: false },
      { programYearId: PY_2027, name: '2027-28 FY', isPreRelease },
    ],
  },
});

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.sendStatus = jest.fn().mockReturnValue(res);
  return res;
}

const mockReq = (user, extra = {}) => ({ session: { passport: { user } }, params: {}, body: {}, ...extra });

beforeEach(() => {
  jest.clearAllMocks();
  getCachedLookups.mockResolvedValue(lookupsWith(true));
});

describe('getIsSoftLaunchContact', () => {
  it('reads add-on roles from the ccof_contact_ofm_portal_role N:N and keys off role number "14"', async () => {
    getOperation.mockResolvedValue({ ccof_contact_ofm_portal_role: [{ ofm_portal_role_number: '10' }, { ofm_portal_role_number: '14', ofm_name: 'PreRelease' }] });
    await expect(getIsSoftLaunchContact(CONTACT_ID)).resolves.toBe(true);
    expect(getOperation).toHaveBeenCalledWith(`contacts(${CONTACT_ID})?$select=contactid&$expand=ccof_contact_ofm_portal_role($select=ofm_portal_role_number;$filter=statecode eq 0)`);
  });

  it('is false without role 14, even if a role is named "Soft Launch"', async () => {
    getOperation.mockResolvedValue({ ccof_contact_ofm_portal_role: [{ ofm_portal_role_number: '10', ofm_name: 'Soft Launch' }] });
    await expect(getIsSoftLaunchContact(CONTACT_ID)).resolves.toBe(false);
  });

  it('fails safe to false when the N:N cannot be read, and never queries with a non-GUID', async () => {
    getOperation.mockRejectedValue(new Error('403 from Dynamics'));
    await expect(getIsSoftLaunchContact(CONTACT_ID)).resolves.toBe(false);
    await expect(getIsSoftLaunchContact("x') or 1 eq 1")).resolves.toBe(false);
    expect(getOperation).toHaveBeenCalledTimes(1);
  });
});

describe('canAccessProgramYear / filterByProgramYearAccess', () => {
  it.each`
    user                        | programYearId            | expected
    ${softLaunchUser}           | ${PY_2027}               | ${true}
    ${standardUser}             | ${PY_2026}               | ${true}
    ${standardUser}             | ${PY_2027}               | ${false}
    ${standardUser}             | ${PY_2027.toUpperCase()} | ${false}
    ${standardUser}             | ${PY_NOT_IN_LIST}        | ${true}
    ${standardUser}             | ${undefined}             | ${false}
    ${standardUser}             | ${''}                    | ${false}
    ${standardUser}             | ${`{${PY_2027}}`}        | ${false}
    ${undefined}                | ${PY_2027}               | ${false}
    ${{ isSoftLaunch: 'true' }} | ${PY_2027}               | ${false}
  `('user=$user year=$programYearId -> $expected', async ({ user, programYearId, expected }) => {
    await expect(canAccessProgramYear(user, programYearId)).resolves.toBe(expected);
  });

  it('lets everyone in once the flag is cleared (general release)', async () => {
    getCachedLookups.mockResolvedValue(lookupsWith(false));
    await expect(canAccessProgramYear(standardUser, PY_2027)).resolves.toBe(true);
  });

  it.each`
    failure                       | mockLookups
    ${'lookups reject'}           | ${() => getCachedLookups.mockRejectedValue(new Error('lookups down'))}
    ${'lookups are missing'}      | ${() => getCachedLookups.mockResolvedValue(undefined)}
    ${'there is no list'}         | ${() => getCachedLookups.mockResolvedValue({ programYear: {} })}
    ${'the list is not an array'} | ${() => getCachedLookups.mockResolvedValue({ programYear: { list: {} } })}
  `('throws for a standard user but still allows Soft Launch when $failure', async ({ mockLookups }) => {
    mockLookups();
    await expect(canAccessProgramYear(standardUser, PY_2026)).rejects.toThrow();
    await expect(filterByProgramYearAccess(standardUser, [{ programYearId: PY_2027 }], (fa) => fa.programYearId)).rejects.toThrow();
    await expect(canAccessProgramYear(softLaunchUser, PY_2027)).resolves.toBe(true);
  });

  it('denies a record with an invalid id without calling Dynamics', async () => {
    await expect(canAccessProgramYear(standardUser, { entitySet: 'ccof_applications', id: 'not-a-guid' })).resolves.toBe(false);
    expect(getOperation).not.toHaveBeenCalled();
  });

  it('denies a record that is not found or has no program year', async () => {
    const record = { entitySet: 'ccof_applications', id: APP_ID };
    getOperation.mockResolvedValueOnce({ _ccof_programyear_value: null });
    await expect(canAccessProgramYear(standardUser, record)).resolves.toBe(false);
    getOperation.mockRejectedValueOnce(new Error('API Get error'));
    await expect(canAccessProgramYear(standardUser, record)).resolves.toBe(false);
  });

  it('uses the custom program year field in the URL and the read', async () => {
    getOperation.mockResolvedValue({ _ccof_program_year_value: PY_2026, _ccof_programyear_value: PY_2027 });
    await expect(canAccessProgramYear(standardUser, { entitySet: 'ccof_applicationccfris', id: APP_ID, field: '_ccof_program_year_value' })).resolves.toBe(true);
    expect(getOperation).toHaveBeenCalledWith(`ccof_applicationccfris(${APP_ID})?$select=_ccof_program_year_value`);
  });

  it('only looks up the record for restricted users', async () => {
    await expect(canAccessProgramYear(softLaunchUser, { entitySet: 'ccof_funding_agreements', id: FA_ID })).resolves.toBe(true);
    expect(getOperation).not.toHaveBeenCalled();
    getOperation.mockResolvedValue({ _ccof_programyear_value: PY_2027 });
    await expect(canAccessProgramYear(standardUser, { entitySet: 'ccof_funding_agreements', id: FA_ID })).resolves.toBe(false);
    expect(getOperation).toHaveBeenCalledWith(`ccof_funding_agreements(${FA_ID})?$select=_ccof_programyear_value`);
  });

  it('filters pre-release items for standard users only', async () => {
    const fas = [
      { id: 26, programYearId: PY_2026 },
      { id: 27, programYearId: PY_2027 },
    ];
    expect((await filterByProgramYearAccess(standardUser, fas, (fa) => fa.programYearId)).map((fa) => fa.id)).toEqual([26]);
    expect(await filterByProgramYearAccess(softLaunchUser, fas, (fa) => fa.programYearId)).toEqual(fas);
  });
});

describe('endpoint checks', () => {
  it('GET /user returns a 500 to a standard user when the lookups fail', async () => {
    axios.get.mockResolvedValue({ data: { contactid: CONTACT_ID, application: [{ ccof_ProgramYear: { ccof_name: '2027-28 FY', ccof_program_yearid: PY_2027 } }] } });
    getOperation.mockResolvedValue({ ccof_contact_ofm_portal_role: [] });
    getCachedLookups.mockRejectedValue(new Error('lookups down'));
    const res = mockRes();
    await getUserInfo(mockReq({ jwt: 'jwt', _json: {} }), res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Unable to determine program year access' });
  });

  describe('POST /application/renew', () => {
    it('404s a standard user renewing into the pre-release year, without creating anything', async () => {
      const res = mockRes();
      await renewCCOFApplication(mockReq(standardUser, { body: { programYearId: PY_2027 } }), res);
      expect(res.sendStatus).toHaveBeenCalledWith(404);
      expect(postOperation).not.toHaveBeenCalled();
    });

    it('404s a standard user renewing without a programYearId while a year is pre-release', async () => {
      const res = mockRes();
      await renewCCOFApplication(mockReq(standardUser, { body: { providerType: 'GROUP' } }), res);
      expect(res.sendStatus).toHaveBeenCalledWith(404);
      expect(postOperation).not.toHaveBeenCalled();
    });

    it('lets a Soft Launch user renew into the pre-release year', async () => {
      const res = mockRes();
      await renewCCOFApplication(mockReq(softLaunchUser, { body: { programYearId: PY_2027 } }), res);
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('FA view, PDF and sign', () => {
    const faReq = (user) => mockReq(user, { params: { fundingAgreementId: FA_ID }, body: { consentCheck: true } });

    it('404s a standard user on a pre-release FA for view, PDF and PATCH', async () => {
      getOperation.mockResolvedValue({ ccof_funding_agreementid: FA_ID, _ccof_programyear_value: PY_2027 });
      for (const handler of [getFundingAgreement, getFundingAgreementPDF, updateFundingAgreement]) {
        const res = mockRes();
        await handler(faReq(standardUser), res);
        expect(res.sendStatus).toHaveBeenCalledWith(404);
      }
      expect(patchOperationWithObjectId).not.toHaveBeenCalled();
    });

    it.each`
      user              | programYearId
      ${standardUser}   | ${PY_2026}
      ${softLaunchUser} | ${PY_2027}
    `('allows view and sign when access is allowed ($programYearId)', async ({ user, programYearId }) => {
      getOperation.mockResolvedValue({ ccof_funding_agreementid: FA_ID, _ccof_programyear_value: programYearId });
      for (const handler of [getFundingAgreement, updateFundingAgreement]) {
        const res = mockRes();
        await handler(faReq(user), res);
        expect(res.status).toHaveBeenCalledWith(200);
      }
    });
  });

  describe('GET /fundingAgreements/latest-action-status', () => {
    it("gives a standard user the 2026-27 FA's status when a newer 2027-28 FA exists", async () => {
      const fa = (id, programYearId, term, status) => ({
        ccof_funding_agreementid: id,
        ccof_version: 1,
        _ccof_programyear_value: programYearId,
        '_ccof_programyear_value@OData.Community.Display.V1.FormattedValue': term,
        'ccof_external_portal_status@OData.Community.Display.V1.FormattedValue': status,
      });
      getOperation.mockImplementation(async (operation) =>
        operation.startsWith('ccof_funding_agreements') ? { value: [fa('fa-2026', PY_2026, '2026-27 FY', 'Active'), fa('fa-2027', PY_2027, '2027-28 FY', 'Drafted – Provider Action Required')] } : { value: [] },
      );
      const res = mockRes();
      await getLatestFundingAgreementActionStatus(mockReq(standardUser, { query: { organizationId: 'org-id' } }), res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ fundingAgreementId: 'fa-2026', programYearId: PY_2026, isProviderActionRequired: false }));
    });
  });

  describe('PATCH /application/declaration/submit/:applicationId', () => {
    it('404s a standard user submitting a pre-release application, without patching it', async () => {
      getOperation.mockResolvedValue({ _ccof_programyear_value: PY_2027 });
      const res = mockRes();
      await submitApplication(mockReq(standardUser, { params: { applicationId: APP_ID } }), res);
      expect(getOperation).toHaveBeenCalledWith(`ccof_applications(${APP_ID})?$select=_ccof_programyear_value`);
      expect(res.sendStatus).toHaveBeenCalledWith(404);
      expect(patchOperationWithObjectId).not.toHaveBeenCalled();
    });

    it('404s a standard user setting a pre-release application to Submitted via PATCH /application/:applicationId', async () => {
      getOperation.mockResolvedValue({ _ccof_programyear_value: PY_2027 });
      const res = mockRes();
      await updateApplication(mockReq(standardUser, { params: { applicationId: APP_ID }, body: { applicationStatus: 'SUBMITTED' } }), res);
      expect(res.sendStatus).toHaveBeenCalledWith(404);
      expect(patchOperationWithObjectId).not.toHaveBeenCalled();
    });

    it('lets a standard user submit a 2026-27 application', async () => {
      getOperation.mockResolvedValue({ _ccof_programyear_value: PY_2026 });
      const res = mockRes();
      await submitApplication(mockReq(standardUser, { params: { applicationId: APP_ID } }), res);
      expect(patchOperationWithObjectId).toHaveBeenCalledWith('ccof_applications', APP_ID, expect.any(Object));
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
