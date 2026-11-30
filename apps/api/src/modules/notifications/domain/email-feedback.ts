export const FEEDBACK_TYPES=['DELIVERY_DELAYED','DELIVERED','FAILED','SUPPRESSED','BOUNCED','COMPLAINED'] as const;
export type EmailFeedbackType=typeof FEEDBACK_TYPES[number];
export type EmailFeedback={providerId:string;kind:EmailFeedbackType};
export class InvalidEmailFeedback extends Error{}
export function feedbackState(kinds:readonly string[]):EmailFeedbackType|null{
 // Delivery is not inferred from API acceptance. Adverse outcomes remain visible
 // even if older positive events arrive later.
 for(let i=FEEDBACK_TYPES.length-1;i>=0;i--){
  const kind=FEEDBACK_TYPES[i];if(kind&&kinds.includes(kind))return kind;
 }
 return null;
}
export function parseEmailFeedback(value:unknown):EmailFeedback|null{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new InvalidEmailFeedback('Invalid event');
 const event=value as Record<string,unknown>;
 const map:Record<string,EmailFeedbackType>={'email.delivery_delayed':'DELIVERY_DELAYED','email.delivered':'DELIVERED','email.failed':'FAILED','email.suppressed':'SUPPRESSED','email.bounced':'BOUNCED','email.complained':'COMPLAINED'};
 if(typeof event.type!=='string')throw new InvalidEmailFeedback('Invalid event type');
 if(!Object.hasOwn(map,event.type))return null;
 const kind=map[event.type]!;
 const data=event.data;
 if(!data||typeof data!=='object'||Array.isArray(data))throw new InvalidEmailFeedback('Invalid event data');
 const providerId=(data as Record<string,unknown>).email_id;
 if(typeof providerId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(providerId))throw new InvalidEmailFeedback('Invalid provider ID');
 return {providerId,kind};
}
