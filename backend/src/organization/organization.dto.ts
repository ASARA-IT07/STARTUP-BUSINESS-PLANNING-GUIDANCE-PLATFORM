import { BadRequestException } from '@nestjs/common';
import type {
  EmploymentType,
  EquipmentCategory,
  EquipmentStatus,
  RolePriority,
} from './organization.types';
import {
  COST_DECIMAL_MULTIPLIER,
  COST_PRECISION_TOLERANCE,
  DEFAULT_CURRENCY,
  DEFAULT_EQUIPMENT_QUANTITY,
  DEFAULT_WEEKLY_CAPACITY_HOURS,
  MAX_EQUIPMENT_UNIT_COST,
  MAX_DATABASE_INTEGER,
  MAX_WEEKLY_CAPACITY_HOURS,
  MIN_WEEKLY_CAPACITY_HOURS,
} from './organization.constants.js';

export interface CreateOrganizationInput {
  name: string;
  currency: string;
}

export interface UpdateOrganizationInput {
  name?: string;
  currency?: string;
}

export interface CreateTeamMemberInput {
  name: string;
  contact: string;
  weeklyCapacity: number;
  workload: number;
  employmentType: EmploymentType;
  skills: string[];
}

export interface UpdateTeamMemberInput {
  name?: string;
  contact?: string;
  weeklyCapacity?: number;
  workload?: number;
  employmentType?: EmploymentType;
  skills?: string[];
}

export interface CreateRoleInput {
  title: string;
  priority: RolePriority;
  assignedMemberId: number | null;
  requiredSkills: string[];
}

export interface UpdateRoleInput {
  title?: string;
  priority?: RolePriority;
  assignedMemberId?: number | null;
  requiredSkills?: string[];
}

export interface CreateEquipmentInput {
  name: string;
  category: EquipmentCategory;
  priority: RolePriority;
  status: EquipmentStatus;
  quantity: number;
  unitCost: number;
  notes: string | null;
}

export interface UpdateEquipmentInput {
  name?: string;
  category?: EquipmentCategory;
  priority?: RolePriority;
  status?: EquipmentStatus;
  quantity?: number;
  unitCost?: number;
  notes?: string | null;
}

type BodyRecord = Record<string, unknown>;

// This module validates and normalizes untrusted JSON bodies before DTO values
// reach the organization service or repository.
const employmentTypes = ['Full-time', 'Part-time', 'Contract'] as const;
const priorities = ['Urgent', 'Medium', 'Low'] as const;
const equipmentCategories = [
  'Sales',
  'Operations',
  'Marketing',
  'Finance',
] as const;
const equipmentStatuses = ['Missing', 'Owned'] as const;

function bodyRecord(value: unknown): BodyRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Request body must be a JSON object.');
  }
  return value as BodyRecord;
}

function has(body: BodyRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function requiredString(body: BodyRecord, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`${key} is required.`);
  }
  return value.trim();
}

function optionalString(body: BodyRecord, key: string): string | undefined {
  if (!has(body, key)) return undefined;
  return requiredString(body, key);
}

function currencyCode(value: string): string {
  const currency = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new BadRequestException(
      'currency must be a three-letter currency code.',
    );
  }
  return currency;
}

function parseFiniteNumber(body: BodyRecord, key: string): number {
  const value = body[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BadRequestException(`${key} must be a finite number.`);
  }
  return value;
}

function optionalNumber(body: BodyRecord, key: string): number | undefined {
  return has(body, key) ? parseFiniteNumber(body, key) : undefined;
}

function positiveId(value: unknown, key: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_DATABASE_INTEGER
  ) {
    throw new BadRequestException(`${key} must be a positive integer.`);
  }
  return value;
}

function skillNames(value: unknown, key: string): string[] {
  if (
    !Array.isArray(value) ||
    value.some((skill) => typeof skill !== 'string')
  ) {
    throw new BadRequestException(`${key} must be an array of skill names.`);
  }
  const unique = new Map<string, string>();
  for (const rawSkill of value) {
    const skill = rawSkill.trim();
    if (!skill)
      throw new BadRequestException(`${key} cannot contain empty skills.`);
    // Preserve the first spelling while preventing duplicate names that differ
    // only by capitalization.
    const normalizedSkillName = skill.toLowerCase();
    if (!unique.has(normalizedSkillName)) {
      unique.set(normalizedSkillName, skill);
    }
  }
  return [...unique.values()];
}

function optionalSkills(body: BodyRecord, key: string): string[] | undefined {
  return has(body, key) ? skillNames(body[key], key) : undefined;
}

function enumValue<const T extends readonly string[]>(
  body: BodyRecord,
  key: string,
  allowed: T,
): T[number] {
  const value = body[key];
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new BadRequestException(
      `${key} must be one of: ${allowed.join(', ')}.`,
    );
  }
  return value;
}

function optionalEnum<const T extends readonly string[]>(
  body: BodyRecord,
  key: string,
  allowed: T,
): T[number] | undefined {
  return has(body, key) ? enumValue(body, key, allowed) : undefined;
}

function validateWeeklyCapacity(value: number): number {
  // Weekly capacity is expressed in whole hours and is limited to 1-168.
  if (
    !Number.isInteger(value) ||
    value < MIN_WEEKLY_CAPACITY_HOURS ||
    value > MAX_WEEKLY_CAPACITY_HOURS
  ) {
    throw new BadRequestException(
      'weeklyCapacity must be an integer from 1 to 168.',
    );
  }
  return value;
}

function validateWorkload(value: number): number {
  // Workload is a non-negative whole-number value; this module does not change
  // or establish a public unit or percentage definition.
  if (!Number.isInteger(value) || value < 0 || value > MAX_DATABASE_INTEGER) {
    throw new BadRequestException('workload must be a non-negative integer.');
  }
  return value;
}

function validateQuantity(value: number): number {
  // Equipment quantities must be positive whole numbers.
  if (!Number.isInteger(value) || value < 1 || value > MAX_DATABASE_INTEGER) {
    throw new BadRequestException('quantity must be a positive integer.');
  }
  return value;
}

function validateUnitCost(value: number): number {
  // Unit costs are bounded and accept at most two decimal places.
  if (
    value < 0 ||
    value > MAX_EQUIPMENT_UNIT_COST ||
    Math.abs(
      value * COST_DECIMAL_MULTIPLIER -
        Math.round(value * COST_DECIMAL_MULTIPLIER),
    ) > COST_PRECISION_TOLERANCE
  ) {
    throw new BadRequestException(
      'unitCost must be non-negative and have no more than two decimal places.',
    );
  }
  return value;
}

function optionalNullableString(
  body: BodyRecord,
  key: string,
): string | null | undefined {
  if (!has(body, key)) return undefined;
  const value = body[key];
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${key} must be a string or null.`);
  }
  return value.trim() || null;
}

export function parseCreateOrganization(
  value: unknown,
): CreateOrganizationInput {
  const body = bodyRecord(value);
  return {
    name: requiredString(body, 'name'),
    currency: currencyCode(
      has(body, 'currency')
        ? requiredString(body, 'currency')
        : DEFAULT_CURRENCY,
    ),
  };
}

export function parseUpdateOrganization(
  value: unknown,
): UpdateOrganizationInput {
  const body = bodyRecord(value);
  const name = optionalString(body, 'name');
  const rawCurrency = optionalString(body, 'currency');
  if (name === undefined && rawCurrency === undefined) {
    throw new BadRequestException(
      'Provide at least one organization field to update.',
    );
  }
  return {
    ...(name === undefined ? {} : { name }),
    ...(rawCurrency === undefined
      ? {}
      : { currency: currencyCode(rawCurrency) }),
  };
}

export function parseCreateTeamMember(value: unknown): CreateTeamMemberInput {
  const body = bodyRecord(value);
  const capacity =
    optionalNumber(body, 'weeklyCapacity') ?? DEFAULT_WEEKLY_CAPACITY_HOURS;
  const enteredWorkloadPercent = optionalNumber(body, 'workload') ?? 0;
  const employmentType = enumValue(body, 'employmentType', employmentTypes);
  return {
    name: requiredString(body, 'name'),
    contact: requiredString(body, 'contact'),
    weeklyCapacity: validateWeeklyCapacity(capacity),
    workload: validateWorkload(enteredWorkloadPercent),
    employmentType,
    skills: has(body, 'skills') ? skillNames(body.skills, 'skills') : [],
  };
}

export function parseUpdateTeamMember(value: unknown): UpdateTeamMemberInput {
  const body = bodyRecord(value);
  const name = optionalString(body, 'name');
  const contact = optionalString(body, 'contact');
  const capacity = optionalNumber(body, 'weeklyCapacity');
  const enteredWorkloadPercent = optionalNumber(body, 'workload');
  const employmentType = optionalEnum(body, 'employmentType', employmentTypes);
  const skills = optionalSkills(body, 'skills');
  if (
    name === undefined &&
    contact === undefined &&
    capacity === undefined &&
    enteredWorkloadPercent === undefined &&
    employmentType === undefined &&
    skills === undefined
  ) {
    throw new BadRequestException(
      'Provide at least one team member field to update.',
    );
  }
  return {
    ...(name === undefined ? {} : { name }),
    ...(contact === undefined ? {} : { contact }),
    ...(capacity === undefined
      ? {}
      : { weeklyCapacity: validateWeeklyCapacity(capacity) }),
    ...(enteredWorkloadPercent === undefined
      ? {}
      : { workload: validateWorkload(enteredWorkloadPercent) }),
    ...(employmentType === undefined ? {} : { employmentType }),
    ...(skills === undefined ? {} : { skills }),
  };
}

export function parseCreateRole(value: unknown): CreateRoleInput {
  const body = bodyRecord(value);
  const assignedMemberId =
    body.assignedMemberId === undefined || body.assignedMemberId === null
      ? null
      : positiveId(body.assignedMemberId, 'assignedMemberId');
  return {
    title: requiredString(body, 'title'),
    priority: has(body, 'priority')
      ? enumValue(body, 'priority', priorities)
      : 'Medium',
    assignedMemberId,
    requiredSkills: has(body, 'requiredSkills')
      ? skillNames(body.requiredSkills, 'requiredSkills')
      : [],
  };
}

export function parseUpdateRole(value: unknown): UpdateRoleInput {
  const body = bodyRecord(value);
  const title = optionalString(body, 'title');
  const priority = optionalEnum(body, 'priority', priorities);
  const requiredSkills = optionalSkills(body, 'requiredSkills');
  let assignedMemberId: number | null | undefined;
  if (has(body, 'assignedMemberId')) {
    assignedMemberId =
      body.assignedMemberId === null
        ? null
        : positiveId(body.assignedMemberId, 'assignedMemberId');
  }
  if (
    title === undefined &&
    priority === undefined &&
    requiredSkills === undefined &&
    assignedMemberId === undefined
  ) {
    throw new BadRequestException('Provide at least one role field to update.');
  }
  return {
    ...(title === undefined ? {} : { title }),
    ...(priority === undefined ? {} : { priority }),
    ...(requiredSkills === undefined ? {} : { requiredSkills }),
    ...(assignedMemberId === undefined ? {} : { assignedMemberId }),
  };
}

export function parseAssignRole(value: unknown): { teamMemberId: number } {
  const body = bodyRecord(value);
  return { teamMemberId: positiveId(body.teamMemberId, 'teamMemberId') };
}

export function parseSkillMatchRequest(body: unknown): {
  teamMemberId: number;
} {
  const request = bodyRecord(body);
  return { teamMemberId: positiveId(request.teamMemberId, 'teamMemberId') };
}

export function parseCreateEquipment(value: unknown): CreateEquipmentInput {
  const body = bodyRecord(value);
  return {
    name: requiredString(body, 'name'),
    category: enumValue(body, 'category', equipmentCategories),
    priority: enumValue(body, 'priority', priorities),
    status: enumValue(body, 'status', equipmentStatuses),
    quantity: validateQuantity(
      has(body, 'quantity')
        ? parseFiniteNumber(body, 'quantity')
        : DEFAULT_EQUIPMENT_QUANTITY,
    ),
    unitCost: validateUnitCost(
      has(body, 'unitCost') ? parseFiniteNumber(body, 'unitCost') : 0,
    ),
    notes: optionalNullableString(body, 'notes') ?? null,
  };
}

export function parseUpdateEquipment(value: unknown): UpdateEquipmentInput {
  const body = bodyRecord(value);
  const name = optionalString(body, 'name');
  const category = optionalEnum(body, 'category', equipmentCategories);
  const priority = optionalEnum(body, 'priority', priorities);
  const status = optionalEnum(body, 'status', equipmentStatuses);
  const rawQuantity = optionalNumber(body, 'quantity');
  const rawUnitCost = optionalNumber(body, 'unitCost');
  const notes = optionalNullableString(body, 'notes');
  if (
    name === undefined &&
    category === undefined &&
    priority === undefined &&
    status === undefined &&
    rawQuantity === undefined &&
    rawUnitCost === undefined &&
    notes === undefined
  ) {
    throw new BadRequestException(
      'Provide at least one equipment field to update.',
    );
  }
  return {
    ...(name === undefined ? {} : { name }),
    ...(category === undefined ? {} : { category }),
    ...(priority === undefined ? {} : { priority }),
    ...(status === undefined ? {} : { status }),
    ...(rawQuantity === undefined
      ? {}
      : { quantity: validateQuantity(rawQuantity) }),
    ...(rawUnitCost === undefined
      ? {}
      : { unitCost: validateUnitCost(rawUnitCost) }),
    ...(notes === undefined ? {} : { notes }),
  };
}
