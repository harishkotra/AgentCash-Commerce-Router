import type { Lead, OutreachMessage, PublishedAsset } from "../types/domain.js";
import { renderPitchEmail } from "../templates/email.js";

export class OutreachService {
  createMessages(leads: Lead[], asset: PublishedAsset, endpointLabel: string): OutreachMessage[] {
    return leads.map((lead) => {
      const email = renderPitchEmail(lead, asset, endpointLabel);
      return {
        to: lead.email,
        subject: email.subject,
        bodyText: email.body
      };
    });
  }
}
