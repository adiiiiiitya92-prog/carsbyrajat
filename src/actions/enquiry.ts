import type * as E from "@server/actions/enquiry";
import { action } from "@/lib/action";

export type { EnquiryState } from "@server/actions/enquiry";

export const submitEnquiry = action<typeof E.submitEnquiry>("submitEnquiry");
export const recordCarShare = action<typeof E.recordCarShare>("recordCarShare");
