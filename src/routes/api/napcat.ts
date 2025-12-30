import { db } from "@/db";
import { messages } from "@/db/schema";
import { EventType, OB11MessageData } from "@/types";
import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";

interface OneBotEvent {
  time: number; // 事件发生的时间戳
  self_id: number; // 机器人自身 QQ 号
  post_type: EventType; // 事件类型
}

interface OB11BaseNoticeEvent extends OneBotEvent {
  post_type: EventType.NOTICE;
  // 具体通知类型在子类中定义
}

interface OB11GroupNoticeEvent extends OB11BaseNoticeEvent {
  group_id: number; // 群号
  user_id: number; // 用户 QQ 号
}

interface OB11GroupRecallNoticeEvent extends OB11GroupNoticeEvent {
  notice_type: "group_recall"; // 群消息撤回
  operator_id: number; // 操作者 QQ 号
  message_id: number; // 被撤回的消息 ID
}

interface OB11GroupEssenceEvent extends OB11GroupNoticeEvent {
  notice_type: "essence"; // 精华消息
  message_id: number; // 消息 ID
  sender_id: number; // 消息发送者 QQ 号
  operator_id: number; // 操作者 QQ 号
  sub_type: "add" | "delete"; // 添加/删除精华
}
interface MsgEmojiLike {
  emoji_id: string; // 表情 ID
  count: number; // 回应数量
}

interface OB11GroupMsgEmojiLikeEvent extends OB11GroupNoticeEvent {
  notice_type: "group_msg_emoji_like"; // 表情回应
  message_id: number; // 消息 ID
  likes: MsgEmojiLike[]; // 表情信息列表
}

interface OB11PokeEvent extends OB11BaseNoticeEvent {
  notice_type: "notify"; // 通知
  sub_type: "poke"; // 戳一戳
  target_id: number; // 被戳者 QQ 号
  user_id: number; // 戳者 QQ 号
}

interface OB11GroupPokeEvent extends OB11PokeEvent {
  group_id: number; // 群号
  raw_info: unknown; // 原始信息
}

interface OB11BaseMessageEvent extends OneBotEvent {
  post_type: EventType.MESSAGE; // 消息事件
  message_type: "private" | "group";
  // 具体消息类型在子类中定义
  message_id: number; // 消息 ID
  user_id: number; // 发送者 QQ 号
  message: string | OB11MessageData[]; // 消息内容
  raw_message: string; // 原始消息内容
}

interface OB11GroupMessageEvent extends OB11BaseMessageEvent {
  message_type: "group"; // 群聊消息
  group_id: number; // 群号
  anonymous: any | null; // 匿名信息
  sender: {
    // 发送者信息
    user_id: number; // 发送者 QQ 号
    nickname: string; // 昵称
    card: string; // 群名片
    role: "owner" | "admin" | "member"; // 角色
    title: string; // 专属头衔
    level: string; // 成员等级
  };
}

const isTargetGroupEvent = (obj: any): obj is OB11GroupMessageEvent => {
  const event = obj as OneBotEvent;
  if (event?.post_type !== EventType.MESSAGE) return false;
  const msgEvent = obj as OB11BaseMessageEvent;
  if (msgEvent?.message_type !== "group") return false;
  const groupMsgEvent = msgEvent as OB11GroupMessageEvent;
  return groupMsgEvent?.group_id === Number(process.env.TARGET_GROUP_ID);
};

const isRecall = (obj: any): obj is OB11GroupRecallNoticeEvent => {
  const event = obj as OneBotEvent;
  if (event?.post_type !== EventType.NOTICE) return false;
  const noticeEvent = obj as OB11BaseNoticeEvent;
  if (noticeEvent?.post_type !== EventType.NOTICE) return false;
  const groupNoticeEvent = noticeEvent as OB11GroupNoticeEvent;
  if (!("group_id" in groupNoticeEvent)) return false;
  const recallEvent = groupNoticeEvent as OB11GroupRecallNoticeEvent;
  return (
    recallEvent?.notice_type === "group_recall" &&
    groupNoticeEvent.group_id === Number(process.env.TARGET_GROUP_ID)
  );
};

const isEssence = (obj: any): obj is OB11GroupEssenceEvent => {
  const event = obj as OneBotEvent;
  if (event?.post_type !== EventType.NOTICE) return false;
  const noticeEvent = obj as OB11BaseNoticeEvent;
  if (noticeEvent?.post_type !== EventType.NOTICE) return false;
  const groupNoticeEvent = noticeEvent as OB11GroupNoticeEvent;
  if (!("group_id" in groupNoticeEvent)) return false;
  const essenceEvent = groupNoticeEvent as OB11GroupEssenceEvent;
  return (
    essenceEvent?.notice_type === "essence" &&
    groupNoticeEvent.group_id === Number(process.env.TARGET_GROUP_ID)
  );
};

export const Route = createFileRoute("/api/napcat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = await request.json();
        if (isTargetGroupEvent(payload)) {
          await insertMessage(payload);
          console.log(`Inserted message ID: ${payload.message_id}`);
        } else if (isRecall(payload)) {
          await recallMessage(payload.message_id);
          console.log(`Recalled message ID: ${payload.message_id}`);
        } else if (isEssence(payload)) {
          await setEssenceMessage(
            payload.message_id,
            payload.sub_type === "add",
          );
          console.log(
            `Set essence for message ID: ${payload.message_id} to ${payload.sub_type === "add"}`,
          );
        }
        return new Response(null, { status: 204 });
      },
    },
  },
});

async function insertMessage(event: OB11GroupMessageEvent) {
  await db.insert(messages).values({
    time: new Date(event.time * 1000),
    user_id: event.user_id as number,
    user_nickname: event.sender.nickname,
    user_role: event.sender.role,
    message_id: event.message_id,
    message: event.message,
  });
}

async function recallMessage(messageId: number) {
  await db
    .update(messages)
    .set({ recalled: true })
    .where(eq(messages.message_id, messageId));
}

async function setEssenceMessage(messageId: number, isEssence: boolean) {
  await db
    .update(messages)
    .set({ isEssence })
    .where(eq(messages.message_id, messageId));
}
