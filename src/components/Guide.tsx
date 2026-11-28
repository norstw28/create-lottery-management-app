"use client";

import { SectionHead } from "./ui";

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 border-b border-dashed border-ink/25 py-3 last:border-b-0">
      <span className="tabnum mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center bg-lot text-[14px] font-bold text-white">
        {n}
      </span>
      <div className="min-w-0">
        <div className="text-[16px] font-semibold">{title}</div>
        <div className="mt-1 text-[14px] leading-relaxed text-ink2">{children}</div>
      </div>
    </li>
  );
}

export default function Guide() {
  return (
    <div>
      <SectionHead no="๖" title="ติดตั้งลงมือถือ & แปลงเป็น .apk" sub="ไม่ต้องเขียนโค้ด ไม่ต้องมีคอมพิวเตอร์" />

      <div className="mb-5 border-2 border-ink bg-ink px-4 py-3 text-paper">
        <p className="text-[15px] leading-relaxed">
          <b className="text-[#7ee0a8]">ใช้ได้ทันทีตอนนี้</b> — เว็บแอปนี้ทำงานเหมือนแอปจริง
          เปิดผ่านเบราว์เซอร์มือถือได้เลย เก็บข้อมูลทั้งบนเครื่องและเซิร์ฟเวอร์
          ขั้นถัดไปคือการทำไฟล์ <b className="text-[#e8b93c]">.apk</b> เพื่อติดตั้งให้เหมือนแอปทั่วไป
        </p>
      </div>

      <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
        วิธีที่ 1 · ใช้เลยภายใน 1 นาที (ยังไม่ต้องมี .apk)
      </h3>
      <ol className="mb-7 border border-ink/30 bg-white/50 px-4">
        <Step n="1" title="เปิดเว็บนี้ด้วย Chrome บนมือถือ">
          อย่าลืมให้อยู่บน <b>https</b> และใช้เบราว์เซอร์ Chrome (แอนดรอยด์)
        </Step>
        <Step n="2" title="กดปุ่ม ⋮ มุมขวาบน แล้วเลือก “เพิ่มไปยังหน้าจอหลัก”">
          ไอคอน “ตัดหวย” จะขึ้นบนหน้าจอหลัก กดเปิดแล้วเต็มจอ ไม่มีแถบที่อยู่เว็บ
        </Step>
        <Step n="3" title="ใช้งานได้ทันที แม้เน็ตหลุด">
          รายการคีย์ เลขอั้น และเรทราคา ถูกเก็บสำรองไว้ในเครื่องแล้ว และซิงก์ขึ้นเซิร์ฟเวอร์อัตโนมัติเมื่อเน็ตกลับมา
        </Step>
      </ol>

      <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
        วิธีที่ 2 · สร้างไฟล์ .apk ฟรี ด้วย PWABuilder (ไม่ต้องเขียนโค้ด)
      </h3>
      <ol className="mb-7 border border-ink/30 bg-white/50 px-4">
        <Step n="1" title="นำเว็บแอปขึ้นออนไลน์ก่อน">
          ต้องมีลิงก์ https ของแอปนี้ (เช่น บน Vercel / Netlify / เซิร์ฟเวอร์ของคุณ)
          เพราะ .apk ต้องชี้ไปที่ที่อยู่เว็บจริง
        </Step>
        <Step n="2" title="ไปที่ pwabuilder.com แล้ววางลิงก์เว็บ">
          กดปุ่ม <b>Start</b> → เครื่องมือจะตรวจเว็บและสร้าง manifest ให้เอง
        </Step>
        <Step n="3" title="เลือกแท็บ Package for stores → Android">
          เลือกแพ็กเกจแบบ <b>.apk</b> (ติดตั้งตรงได้เลย) หรือ <b>.aab</b> (ใช้อัปโหลดขึ้น Google Play)
        </Step>
        <Step n="4" title="กด Download package">
          ได้ไฟล์ .zip → แตกไฟล์จะเจอบนแอป <b>.apk</b> พร้อมด้วยลายเซ็น
        </Step>
        <Step n="5" title="ส่งไฟล์ .apk เข้ามือถือผ่าน LINE / สายชาร์จ แล้วเปิดติดตั้ง">
          ระบบจะถาม “ติดตั้งจากแหล่งที่ไม่รู้จัก” → เปิดสิทธิ์ให้เบราว์เซอร์/ไฟล์นั้นชั่วคราว แล้วกดติดตั้ง
        </Step>
      </ol>

      <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
        วิธีที่ 3 · ไม่มีคอมเลย ใช้มือถือเครื่องเดียว
      </h3>
      <ol className="mb-7 border border-ink/30 bg-white/50 px-4">
        <Step n="1" title="ใช้แอปแปลงเว็บเป็น APK บน Play Store">
          เช่น <b>WebIntoApp</b>, <b>Website 2 APK</b> — วางลิงก์เว็บ กดสร้าง ได้ไฟล์ .apk ส่งเข้าเครื่องได้เลย
        </Step>
        <Step n="2" title="หรือใช้ BrowserStack / บริการออนไลน์ที่สร้าง APK จาก URL">
          ขั้นตอนจะเหมือน PWABuilder ทำบนมือถือผ่านเบราว์เซอร์ได้ทั้งหมด
        </Step>
        <Step n="3" title="ถ้าไม่ต้องการติดตั้งจริง ๆ">
          ใช้แบบ “เพิ่มไปยังหน้าจอหลัก” ตามวิธีที่ 1 ก็ได้ประสบการณ์ใกล้เคียงแอป 100%
        </Step>
      </ol>

      <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[.18em] text-ink2">
        ข้อควรระวัง
      </h3>
      <ul className="space-y-2 text-[14px] leading-relaxed text-ink2">
        <li className="border-l-4 border-lot pl-3">
          <b>.apk ที่แจกควรเป็นเวอร์ชันเดียวกับเว็บ</b> — อัปเดตเว็บแล้ว APK เดิมจะดึงข้อมูลล่าสุดอัตโนมัติ เพราะเก็บข้อมูลไว้ที่เซิร์ฟเวอร์
        </li>
        <li className="border-l-4 border-lot pl-3">
          อย่าส่งไฟล์ .apk ให้คนแปลกหน้า และอย่าติดตั้งไฟล์ที่ไม่ทราบแหล่งที่มา — ใช้กับลูกค้าในวงของคุณเท่านั้น
        </li>
        <li className="border-l-4 border-lot pl-3">
          ข้อมูลยอด เลขอั้น และเรท เก็บทั้งในเครื่องและเซิร์ฟเวอร์ — ควรกด “บันทึกบิล” ทุกวันเพื่อเก็บหลักฐาน
        </li>
        <li className="border-l-4 border-lot pl-3">
          ตรวจสอบเรทจ่ายและวงเงินก่อนเปิดรับจริงทุกงวด ระบบนี้เป็นเครื่องมือช่วยคิดเงิน ไม่ใช่ผู้รับผิดชอบยอด
        </li>
      </ul>
    </div>
  );
}
