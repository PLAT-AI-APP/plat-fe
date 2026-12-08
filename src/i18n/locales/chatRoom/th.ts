import type ko from "./ko";

const th: typeof ko = {
  chatRoom: {
    closedNotice:
      "ตัวละครถูกลบแล้ว จึงไม่สามารถแชตต่อได้ แต่ยังดูบทสนทนาเดิมได้",
    reviewPendingNotice: "ตัวละครอยู่ระหว่างการตรวจสอบ จึงยังแชตไม่ได้ เมื่อได้รับอนุมัติแล้วจะแชตต่อได้",
    moderatedNotice: "ตัวละครถูกจำกัดการใช้งานหรือไม่ผ่านการตรวจสอบ จึงยังแชตไม่ได้ แต่ยังดูบทสนทนาเดิมได้",
    handoverPendingLabel: "กำลังตรวจสอบ",
    handoverPendingNotice: "ยังสนทนาต่อได้ตามปกติ",
    generatedNotice: "บทสนทนานี้สร้างโดย AI อาจไม่ตรงกับบุคคลหรือข้อเท็จจริงจริง",
    sidebar: {
      title: "ตั้งค่าห้องแชต",
      back: "ย้อนกลับ",
      openSettings: "เปิดการตั้งค่าห้องแชต",
      close: "ปิดการตั้งค่าห้องแชต",
      backToSettings: "กลับไปที่การตั้งค่าห้องแชต",
      ownedNotes: "โน้ตที่มี",
      userSettings: "การตั้งค่าผู้ใช้",
      memoryLog: "บันทึกความจำ",
      chatSettings: "ตั้งค่าสภาพแวดล้อมแชต",
      memory: "บทสนทนาที่ผ่านมา",
      pastConversations: "บทสนทนาที่ผ่านมา",
      memoryDescription:
        "ระบบจะสรุปอัตโนมัติทุก 20 ข้อความเพื่อให้ตัวละครจดจำได้นานขึ้น เนื้อหานี้จะยังอยู่แม้ลบหรือสร้างบทสนทนาใหม่ หากมีอะไรเปลี่ยนไปโปรดแก้ไขเอง",
      memoryPlaceholder:
        "เขียนสิ่งที่คุณต้องการให้ตัวละครจดจำจากบทสนทนาที่ผ่านมา",
      memorySaveButton: "บันทึก",
      memorySavedToast: "บันทึกความจำระยะยาวแล้ว",
      memoryChangedToast:
        "ระหว่างนี้บทสนทนาถูกสรุปใหม่แล้ว โหลดเนื้อหาล่าสุดให้แล้ว โปรดแก้ไขอีกครั้ง",
      persona: "Persona",
      userNote: "โน้ตผู้ใช้",
      assetGallery: "แกลเลอรีแอสเซ็ต",
      assetGalleryEmpty: "ยังไม่มีแอสเซ็ต",
      assetTotal: "ทั้งหมด  {count} รายการ",
      suggestedReply: "คำตอบแนะนำ",
      novelView: "อ่านแบบนิยาย",
      assetView: "แสดงแอสเซ็ต",
      assetLocked: "แอสเซ็ตที่ล็อกอยู่",
      backToAssetGallery: "กลับไปที่แกลเลอรีแอสเซ็ต",
      restartChat: "เริ่มบทสนทนาใหม่",
      leaveChat: "ออกจากห้องแชต",
    },
  },
};

export default th;
