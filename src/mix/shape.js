// Phase 03.1 R1 · what a mix says about ITSELF: its roles, which of them it requires, what kind of space it is placed on.
//
// A mix is complete when the roles IT declares as required have members. No template decides that from outside: the four
// role structures of the course deck are composition knowledge to draw on, and a mix may use one, combine several, rename
// roles or invent its own. A role nobody declared required is optional: leaving it empty is a remark, not a defect.
import { isNum, slug, uniq } from './util.js';

export const SPATIAL_INPUTS = { area_fill: 'area', row: 'line', points: 'points', custom: 'unknown', unknown: 'unknown' };
export const SPATIAL_INPUT_NOTE = {
  area: 'placed by filling an area: the scope\'s bed × cell fragments are the spatial input, and site fit is read as area',
  line: 'placed along a line: the spatial input is a centre line that Phase 04 will hold. No line exists yet; the area figures of the scope describe the beds the line would run through, they are NOT a fit of the row',
  points: 'placed on given points: the spatial input is a point set that Phase 04 will hold. No points exist yet; area figures describe the beds, not the points',
  unknown: 'no reader for this pattern',
};
export const spatialInputOf = (pattern) => SPATIAL_INPUTS[pattern] || 'unknown';
export const roleKey = (m) => m.roleId || slug(m.role || '');

// The role list of a mix. A mix made before R1 (or by hand, member by member) declares none: then every role its members
// name is one of its roles, and all of them are required, because that is all the mix says about itself.
export function rolesOf(mix) {
  if (Array.isArray(mix.roles) && mix.roles.length) return mix.roles;
  return uniq((mix.members || []).map(roleKey)).map((id) => { const m = mix.members.find((x) => roleKey(x) === id); return { id, name: m.role, required: true, declared: false }; });
}
// -> { status: complete | incomplete, requiredOpen, optionalOpen, filled, undeclared }
export function completeness(mix) {
  const roles = rolesOf(mix), has = (r) => (mix.members || []).some((m) => roleKey(m) === r.id || m.role === r.name), anyOf = mix.requiredAnyOf || [];
  const requiredOpen = roles.filter((r) => r.required && !has(r)).map((r) => ({ roleId: r.id, name: r.name, reason: r.openReason || 'no member holds this required role', lacks: r.lacks || [] }));
  for (const group of anyOf) if (!group.some((id) => { const r = roles.find((x) => x.id === id); return r && has(r); })) requiredOpen.push({ roleId: group.join('|'), name: group.map((id) => (roles.find((x) => x.id === id) || { name: id }).name).join(' or '), reason: 'the mix requires at least one of these roles and none has a member', lacks: [] });
  const optionalOpen = roles.filter((r) => !r.required && !has(r) && !anyOf.some((g) => g.includes(r.id))).map((r) => ({ roleId: r.id, name: r.name, reason: r.openReason || 'optional role without a member', lacks: r.lacks || [] }));
  const undeclared = uniq((mix.members || []).filter((m) => !roles.some((r) => r.id === roleKey(m) || r.name === m.role)).map((m) => m.role));
  return { status: requiredOpen.length ? 'incomplete' : 'complete', basis: Array.isArray(mix.roles) && mix.roles.length ? 'the roles this mix declares' : 'the roles its members name (none declared)', requiredOpen, optionalOpen, filled: roles.filter(has).map((r) => r.id), required: roles.filter((r) => r.required).map((r) => r.id), undeclared,
    note: 'complete means: every role THIS mix requires has a member. It is not a comparison with any template and says nothing about site fit.' };
}
// does a member count as present for proportions: a positive count, or a cover share still waiting for a radius
export const hasShare = (m) => (isNum(m.weight) && m.weight > 0) || (m.weight === null && m.proportion && m.proportion.intent === 'cover' && m.proportion.value > 0);
