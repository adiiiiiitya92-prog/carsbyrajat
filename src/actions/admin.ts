/** The admin actions, run on the API. Same names and arguments as server/actions/admin.ts. */
import type * as A from "@server/actions/admin";
import { action } from "@/lib/action";

export type { ActionResult } from "@server/actions/admin";

export const login = action<typeof A.login>("login");
export const logout = action<typeof A.logout>("logout");
export const getUploadTickets = action<typeof A.getUploadTickets>("getUploadTickets");
export const saveCar = action<typeof A.saveCar>("saveCar");
export const setCarStatus = action<typeof A.setCarStatus>("setCarStatus");
export const toggleFeatured = action<typeof A.toggleFeatured>("toggleFeatured");
export const deleteCar = action<typeof A.deleteCar>("deleteCar");
export const updateLead = action<typeof A.updateLead>("updateLead");
export const deleteLead = action<typeof A.deleteLead>("deleteLead");
export const saveSettings = action<typeof A.saveSettings>("saveSettings");
export const createUser = action<typeof A.createUser>("createUser");
export const updateUser = action<typeof A.updateUser>("updateUser");
export const changePassword = action<typeof A.changePassword>("changePassword");
export const clearErrors = action<typeof A.clearErrors>("clearErrors");
export const createRequirement = action<typeof A.createRequirement>("createRequirement");
export const setRequirementStatus = action<typeof A.setRequirementStatus>("setRequirementStatus");
export const deleteRequirement = action<typeof A.deleteRequirement>("deleteRequirement");
export const createFollowUp = action<typeof A.createFollowUp>("createFollowUp");
export const completeFollowUp = action<typeof A.completeFollowUp>("completeFollowUp");
export const rescheduleFollowUp = action<typeof A.rescheduleFollowUp>("rescheduleFollowUp");
export const deleteFollowUp = action<typeof A.deleteFollowUp>("deleteFollowUp");
export const saveFeaturedOrder = action<typeof A.saveFeaturedOrder>("saveFeaturedOrder");
export const savePinnedOrder = action<typeof A.savePinnedOrder>("savePinnedOrder");
export const saveRotation = action<typeof A.saveRotation>("saveRotation");
export const saveAd = action<typeof A.saveAd>("saveAd");
export const toggleAd = action<typeof A.toggleAd>("toggleAd");
export const moveAd = action<typeof A.moveAd>("moveAd");
export const deleteAd = action<typeof A.deleteAd>("deleteAd");
export const updatePermissions = action<typeof A.updatePermissions>("updatePermissions");
export const decideApproval = action<typeof A.decideApproval>("decideApproval");
export const assignLead = action<typeof A.assignLead>("assignLead");
