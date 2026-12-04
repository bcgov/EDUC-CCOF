import ApplicationService from '@/services/applicationService';
import ChangeRequestService from '@/services/changeRequestService';
import { PROGRAM_YEAR_LANGUAGE_TYPES } from '@/utils/constants.js';

const V3 = 3;
const V4 = 4;
const FY2025_26 = PROGRAM_YEAR_LANGUAGE_TYPES.FY2025_26;
const HISTORICAL = PROGRAM_YEAR_LANGUAGE_TYPES.HISTORICAL;

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

function childCareType() {
  const fees = Object.fromEntries(MONTHS.map((month) => [`approvedFee${month}`, 1000]));
  return { feeFrequency: 'Monthly', ...fees };
}

// An RFI where every pre-existing section is answered "No"
function baseRfi(overrides = {}) {
  return {
    exceptionalCircumstances: 0,
    feeIncreaseDueToWage: 0,
    feeIncreaseExtendedHours: 0,
    IndigenousConnection: 0,
    underservedPop: 0,
    expenseList: [],
    fundingList: [],
    wageList: [],
    expansionList: [],
    indigenousExpenseList: [],
    inclusionExpenseList: [],
    ...overrides,
  };
}

function completeInclusion(overrides = {}) {
  return {
    inclusionEligibleExpenseAndPolicy: 1,
    inclusionBusinessCase: 'Business case',
    inclusionParentFeeScope: 101510000,
    inclusionStaffExpenses: 1,
    inclusionStaffingExplanation: 'Staffing model',
    inclusionExpenseList: [{ id: 'x1', description: 'Ramp', date: '2027-05-10', frequency: 'One-time', expense: 900 }],
    ...overrides,
  };
}

function completeWageIncrease(overrides = {}) {
  return {
    feeIncreaseDueToWage: 1,
    isBargainingAgreement: 1,
    lossOfCareStaff: 1,
    healthAndSafetyConcerns: 0,
    textbox1: 'a',
    textbox2: 'b',
    textbox3: 'c',
    textbox4: 'd',
    textbox5: 'e',
    textbox6: 'f',
    wageList: [
      {
        staffNumber: 2,
        staffRole: 'ECE',
        wageBeforeIncrease: 20,
        wageAfterIncrease: 22,
        averageHours: 35,
        wageDate: '2023-05-01',
      },
    ],
    ...overrides,
  };
}

// MTFI facility with complete parent fees, so the RFI (and AFS) decide the result
function mtfiFacility(overrides = {}) {
  return {
    facilityId: 'facility-1',
    newCcfri: { childCareTypes: [childCareType()] },
    oldCcfri: { childCareTypes: [childCareType()] },
    hasRfi: true,
    rfiApp: baseRfi({ inclusionEligibleExpenseAndPolicy: 0 }),
    languageYearLabel: FY2025_26,
    applicationTemplateVersion: V4,
    ...overrides,
  };
}

describe('ChangeRequestService - MTFI RFI completeness (template V3 and V4)', () => {
  context('isMTFIFacilityComplete', () => {
    it('is complete when the facility has no RFI, even if an RFI model is incomplete', () => {
      const facility = mtfiFacility({ hasRfi: false, rfiApp: baseRfi() });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('is incomplete for an empty facility', () => {
      expect(ChangeRequestService.isMTFIFacilityComplete({})).to.equal(false);
    });

    it('is incomplete when parent fees are incomplete even if the RFI is complete', () => {
      const facility = mtfiFacility({ newCcfri: { childCareTypes: [{ ...childCareType(), approvedFeeApr: null }] } });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(false);
    });

    it('template V3: ignores an unanswered Inclusion section', () => {
      const facility = mtfiFacility({ applicationTemplateVersion: V3, rfiApp: baseRfi() });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('template V3: ignores an incomplete Inclusion section', () => {
      const facility = mtfiFacility({
        applicationTemplateVersion: V3,
        rfiApp: baseRfi({ inclusionEligibleExpenseAndPolicy: 1 }),
      });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('no template version on the facility: ignores the Inclusion section', () => {
      const facility = mtfiFacility({ applicationTemplateVersion: undefined, rfiApp: baseRfi() });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('template V4: is incomplete when the Inclusion Q1 is not answered', () => {
      const facility = mtfiFacility({ rfiApp: baseRfi() });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(false);
    });

    it('template V4: is complete when the Inclusion Q1 is No', () => {
      expect(ChangeRequestService.isMTFIFacilityComplete(mtfiFacility())).to.equal(true);
    });

    [
      ['business case', { inclusionBusinessCase: '' }],
      ['Q2 parent fee scope', { inclusionParentFeeScope: null }],
      ['Q3 staff expenses', { inclusionStaffExpenses: null }],
      ['Q3 explanation (Q3 = Yes)', { inclusionStaffingExplanation: '' }],
      ['expense rows', { inclusionExpenseList: [] }],
      [
        'a complete expense row',
        { inclusionExpenseList: [{ id: 'x1', description: 'Ramp', date: null, frequency: 'Daily', expense: 1 }] },
      ],
    ].forEach(([missing, overrides]) => {
      it(`template V4: is incomplete when Q1 is Yes and the ${missing} is missing`, () => {
        const facility = mtfiFacility({ rfiApp: baseRfi(completeInclusion(overrides)) });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(false);
      });
    });

    it('template V4: is complete when the Inclusion section is fully answered', () => {
      const facility = mtfiFacility({ rfiApp: baseRfi(completeInclusion()) });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('template V4: is complete when Q3 is No and the Q3 explanation is empty', () => {
      const facility = mtfiFacility({
        rfiApp: baseRfi(completeInclusion({ inclusionStaffExpenses: 0, inclusionStaffingExplanation: null })),
      });
      expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
    });

    it('passes the RFI, the program year label and the template version to isRFIComplete', () => {
      const rfiSpy = cy.spy(ApplicationService, 'isRFIComplete');
      const facility = mtfiFacility();

      ChangeRequestService.isMTFIFacilityComplete(facility);

      expect(rfiSpy).to.have.been.calledWith(facility.rfiApp, FY2025_26, V4);
    });

    context('historical program years (bug fix: label instead of true/false)', () => {
      it('is incomplete when "committed in writing" is not answered', () => {
        const facility = mtfiFacility({
          languageYearLabel: HISTORICAL,
          applicationTemplateVersion: V3,
          rfiApp: baseRfi(completeWageIncrease()),
        });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(false);
      });

      it('is complete when "committed in writing" is answered', () => {
        const facility = mtfiFacility({
          languageYearLabel: HISTORICAL,
          applicationTemplateVersion: V3,
          rfiApp: baseRfi(completeWageIncrease({ increaseInWriting: 0 })),
        });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
      });

      it('non-historical year: "committed in writing" is not required', () => {
        const facility = mtfiFacility({
          languageYearLabel: FY2025_26,
          applicationTemplateVersion: V3,
          rfiApp: baseRfi(completeWageIncrease()),
        });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
      });
    });

    context('Approvable Fee Schedule', () => {
      it('is incomplete when AFS is enabled and incomplete, even if the V4 RFI is complete', () => {
        cy.stub(ApplicationService, 'isAFSComplete').returns(false);
        const facility = mtfiFacility({ enableAfs: true, rfiApp: baseRfi(completeInclusion()) });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(false);
      });

      it('is complete when AFS is enabled and complete, and the V4 RFI is complete', () => {
        cy.stub(ApplicationService, 'isAFSComplete').returns(true);
        const facility = mtfiFacility({ enableAfs: true, rfiApp: baseRfi(completeInclusion()) });
        expect(ChangeRequestService.isMTFIFacilityComplete(facility)).to.equal(true);
      });
    });
  });

  context('isMTFIComplete', () => {
    it('is complete when every facility is complete (V3 and V4 mixed)', () => {
      const facilities = [
        mtfiFacility(),
        mtfiFacility({ facilityId: 'facility-2', applicationTemplateVersion: V3, rfiApp: baseRfi() }),
      ];
      expect(ChangeRequestService.isMTFIComplete(facilities)).to.equal(true);
    });

    it('is incomplete when one V4 facility has an incomplete Inclusion section', () => {
      const facilities = [
        mtfiFacility(),
        mtfiFacility({ facilityId: 'facility-2', rfiApp: baseRfi({ inclusionEligibleExpenseAndPolicy: 1 }) }),
      ];
      expect(ChangeRequestService.isMTFIComplete(facilities)).to.equal(false);
    });

    it('is incomplete when one historical facility is missing "committed in writing"', () => {
      const facilities = [
        mtfiFacility(),
        mtfiFacility({
          facilityId: 'facility-2',
          languageYearLabel: HISTORICAL,
          applicationTemplateVersion: V3,
          rfiApp: baseRfi(completeWageIncrease()),
        }),
      ];
      expect(ChangeRequestService.isMTFIComplete(facilities)).to.equal(false);
    });
  });
});
