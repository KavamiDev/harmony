import { Injectable } from "@nestjs/common";
import { filter, map, Subject } from "rxjs";

/**
 * New messages, pushed to the parents who are connected right now.
 * In memory: correct while the API runs as a single instance. With several,
 * this becomes a Redis channel.
 */
@Injectable()
export class MessageFeed<T = unknown> {
  private readonly posted = new Subject<{ familyId: string; message: T }>();

  publish(familyId: string, message: T) {
    this.posted.next({ familyId, message });
  }

  /** Server-sent events for one family only. */
  forFamily(familyId: string) {
    return this.posted.pipe(
      filter((post) => post.familyId === familyId),
      map((post) => ({ data: post.message as object })),
    );
  }
}
