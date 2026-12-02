"use client";

import type { ReactNode } from "react";
import { Chip, SectionHead } from "./ui";

function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 py-3.5">
      <span className="ball tabnum mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white">
        {n}
      </span>
      <div className="min-w-0">
        <div className="text-[15px] font-semibold text-ink">{title}</div>
        <div className="mt-1 text-[14px] leading-relaxed text-ink2">{children}</div>
      </div>
    </li>
  );
}

export default function Guide() {
  return (
    <div>
      <SectionHead
        no="๖"
        title="ติดตั้งแอป & ไฟล์ APK"
        sub="ไม่ต้องเขียนโค้ด ไม่ต้องมีคอมพิวเตอร์"
      />

      <div className="card mb-5 !border-[#e6d3a7] !bg-[#fdf9ef] px-4 py-3.5">
        <div className="mb-1.5 flex items-center gap-2">
          <Chip tone="green">พร้อมใช้งานทันที</Chip>
          <Chip tone="amber">PWA & Android APK</Chip>
        </div>
        <p className="text-[14px] leading-relaxed text-ink2">
          <b className="text-cash">ใช้ได้ทันทีตอนนี้</b> — เว็บแอปนี้ทำงานเหมือนแอปจริง
          เปิดผ่านเบราว์เซอร์มือถือได้เลย เก็บข้อมูลทั้งบนเครื่องและเซิร์ฟเวอร์
          ขั้นถัดไปคือการทำไฟล์ <b className="text-[#9a6d1e]">.apk</b> เพื่อติดตั้งให้เหมือนแอปทั่วไป
        </p>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chip tone="amber">วิธีที่ 1</Chip>
        <h3 className="text-[13px] font-semibold text-ink">
          ใช้เลยภายใน 1 นาที (ยังไม่ต้องมี .apk)
        </h3>
      </div>
      <ol className="card mb-6 divide-y divide-[#edf0ec] px-4">
        <Step n="1" title="เปิดเว็บนี้ด้วย Chrome บนมือถือ">
          อย่าลืมให้อยู่บน <b className="text-ink">https</b> และใช้เบราว์เซอร์ Chrome (แอนดรอยด์)
        </Step>
        <Step n="2" title="กดปุ่ม ⋮ มุมขวาบน แล้วเลือก “เพิ่มไปยังหน้าจอหลัก”">
          ไอคอน “ตัดหวย” จะขึ้นบนหน้าจอหลัก กดเปิดแล้วเต็มจอ ไม่มีแถบที่อยู่เว็บ
        </Step>
        <Step n="3" title="ใช้งานได้ทันที แม้เน็ตหลุด">
          รายการคีย์ เลขอั้น และเรทราคา ถูกเก็บสำรองไว้ในเครื่องแล้ว
          และซิงก์ขึ้นเซิร์ฟเวอร์อัตโนมัติเมื่อเน็ตกลับมา
        </Step>
      </ol>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chip tone="amber">วิธีที่ 2</Chip>
        <h3 className="text-[13px] font-semibold text-ink">
          สร้างไฟล์ .apk ฟรี ด้วย PWABuilder (ไม่ต้องเขียนโค้ด)
        </h3>
      </div>
      <ol className="card mb-6 divide-y divide-[#edf0ec] px-4">
        <Step n="1" title="นำเว็บแอปขึ้นออนไลน์ก่อน">
          ต้องมีลิงก์ https ของแอปนี้ (เช่น บน Vercel / Netlify / เซิร์ฟเวอร์ของคุณ) เพราะ .apk
          ต้องชี้ไปที่ที่อยู่เว็บจริง
        </Step>
        <Step n="2" title="ไปที่ pwabuilder.com แล้ววางลิงก์เว็บ">
          กดปุ่ม <b className="text-ink">Start</b> → เครื่องมือจะตรวจเว็บและสร้าง manifest ให้เอง
        </Step>
        <Step n="3" title="เลือกแท็บ Package for stores → Android">
          เลือกแพ็กเกจแบบ <b className="text-[#9a6d1e]">.apk</b> (ติดตั้งตรงได้เลย) หรือ{" "}
          <b className="text-ink">.aab</b> (ใช้อัปโหลดขึ้น Google Play)
        </Step>
        <Step n="4" title="กด Download package">
          ได้ไฟล์ .zip → แตกไฟล์จะเจอบนแอป <b className="text-[#9a6d1e]">.apk</b> พร้อมด้วยลายเซ็น
        </Step>
        <Step n="5" title="ส่งไฟล์ .apk เข้ามือถือผ่าน LINE / สายชาร์จ แล้วเปิดติดตั้ง">
          ระบบจะถาม “ติดตั้งจากแหล่งที่ไม่รู้จัก” → เปิดสิทธิ์ให้เบราว์เซอร์/ไฟล์นั้นชั่วคราว
          แล้วกดติดตั้ง
        </Step>
      </ol>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chip tone="amber">วิธีที่ 3</Chip>
        <h3 className="text-[13px] font-semibold text-ink">
          ไม่มีคอมเลย ใช้มือถือเครื่องเดียว
        </h3>
      </div>
      <ol className="card mb-6 divide-y divide-[#edf0ec] px-4">
        <Step n="1" title="ใช้แอปแปลงเว็บเป็น APK บน Play Store">
          เช่น <b className="text-ink">WebIntoApp</b>, <b className="text-ink">Website 2 APK</b> —
          วางลิงก์เว็บ กดสร้าง ได้ไฟล์ .apk ส่งเข้าเครื่องได้เลย
        </Step>
        <Step n="2" title="หรือใช้ BrowserStack / บริการออนไลน์ที่สร้าง APK จาก URL">
          ขั้นตอนจะเหมือน PWABuilder ทำบนมือถือผ่านเบราว์เซอร์ได้ทั้งหมด
        </Step>
        <Step n="3" title="ถ้าไม่ต้องการติดตั้งจริง ๆ">
          ใช้แบบ “เพิ่มไปยังหน้าจอหลัก” ตามวิธีที่ 1 ก็ได้ประสบการณ์ใกล้เคียงแอป 100%
        </Step>
      </ol>

      <div className="mb-2 flex items-center gap-2">
        <Chip tone="red">ข้อควรระวัง</Chip>
        <h3 className="text-[13px] font-semibold text-ink">ก่อนแจกจ่ายหรือเปิดรับจริง</h3>
      </div>
      <div className="card !border-[#efb6c3] !bg-[#fff7f8] p-4">
        <ul className="space-y-3 text-[14px] leading-relaxed text-ink2">
          <li className="border-l-2 border-[#e0677e] pl-3">
            <b className="text-ink">.apk ที่แจกควรเป็นเวอร์ชันเดียวกับเว็บ</b> —
            อัปเดตเว็บแล้ว APK เดิมจะดึงข้อมูลล่าสุดอัตโนมัติ เพราะเก็บข้อมูลไว้ที่เซิร์ฟเวอร์
          </li>
          <li className="border-l-2 border-[#e0677e] pl-3">
            อย่าส่งไฟล์ .apk ให้คนแปลกหน้า และอย่าติดตั้งไฟล์ที่ไม่ทราบแหล่งที่มา —
            ใช้กับลูกค้าในวงของคุณเท่านั้น
          </li>
          <li className="border-l-2 border-[#e0677e] pl-3">
            ข้อมูลยอด เลขอั้น และเรท เก็บทั้งในเครื่องและเซิร์ฟเวอร์ — ควรกด “บันทึกบิล”
            ทุกวันเพื่อเก็บหลักฐาน
          </li>
          <li className="border-l-2 border-[#e0677e] pl-3">
            ตรวจสอบเรทจ่ายและวงเงินก่อนเปิดรับจริงทุกงวด ระบบนี้เป็นเครื่องมือช่วยคิดเงิน
            ไม่ใช่ผู้รับผิดชอบยอด
          </li>
        </ul>
      </div>
    </div>
  );
}
