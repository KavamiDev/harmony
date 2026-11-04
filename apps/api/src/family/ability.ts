import {
  AbilityBuilder,
  createMongoAbility,
  type ForcedSubject,
  type MongoAbility,
  subject,
} from "@casl/ability";
import { ForbiddenException, NotFoundException } from "@nestjs/common";

// Who may do what. The state of a record (pending, already decided…) is checked by the services.

type Action = "read" | "create" | "update" | "answer" | "cancel" | "delete";
type SubjectType = "CustodyChange" | "Event" | "Message" | "Mail" | "Document";
/** The fields the rules look at. */
type Record = { familyId: string; proposedBy?: string | null; mailId?: string | null };
/** Each subject needs its own tag, or CASL types the conditions as `never`. */
type Tagged = { [T in SubjectType]: ForcedSubject<T> & Record }[SubjectType];
export type AppAbility = MongoAbility<[Action, SubjectType | Tagged]>;

export interface MemberRights {
  userId: string;
  familyId: string;
  canWrite: boolean;
}

export function abilityFor({ userId, familyId, canWrite }: MemberRights) {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
  can("read", ["CustodyChange", "Event", "Message", "Mail", "Document"], { familyId });
  can("cancel", "CustodyChange", { familyId, proposedBy: userId });
  if (canWrite) {
    can("create", ["CustodyChange", "Event", "Message", "Document"]);
    can("answer", "CustodyChange", { familyId, proposedBy: { $ne: userId } });
    can("delete", "Event", { familyId });
    can("update", "Document", { familyId });
    can("delete", "Document", { familyId, mailId: null }); // a file that came with a mail stays
  }
  return build();
}

/** Another family's record does not exist; one's own may still be off limits. */
export function authorize<T extends Record>(
  ability: AppAbility,
  action: Action,
  type: SubjectType,
  record: T | null,
): T {
  if (!record || !ability.can("read", subject(type, record))) throw new NotFoundException();
  if (!ability.can(action, subject(type, record))) throw new ForbiddenException();
  return record;
}

export function authorizeCreate(ability: AppAbility, type: SubjectType) {
  if (!ability.can("create", type))
    throw new ForbiddenException("Lecture seule : abonnement expiré.");
}
