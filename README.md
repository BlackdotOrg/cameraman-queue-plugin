# Cameraman Queue – Freelance Cameraman Queue

ปลั๊กอินสำหรับ Buzz: ตารางคิวตากล้องฟรีแลนซ์ของ Perspective · A Buzz plugin: Perspective's freelance cameraman queue.

## ภาษาไทย

**มีอะไรบ้าง**

- **ตารางคิวรายปี** (2566–2569) – วันถ่าย ชื่องาน Job Code ตากล้อง ผู้ช่วย 4 pax Confirm และ Remark
- **ข้อมูล Freelance** – รายชื่อและหน้าที่ของทุกคน
- **ใบเสร็จ / บัตรประชาชน / หนังสือรับรองหัก ณ ที่จ่าย** – เห็นและใช้ได้เฉพาะ Tun และ Jumu

**ใครเห็นอะไร**

| | ตารางคิว · ชื่อ เบอร์ ธนาคาร เลขบัญชี | เลขบัตร ที่อยู่ รูปบัตร ใบเสร็จ | แก้ไข |
|---|---|---|---|
| Tun, Jumu | ✓ | ✓ | ✓ |
| Prae, Pro และเอเจนต์ (Dobby, Pro-support, Lisa) | ✓ | – | – |
| คนอื่นในเซิร์ฟเวอร์ | – | – | – |

ข้อมูลไม่ได้อยู่ใน repository นี้ แต่อยู่ในช่อง Buzz ส่วนตัว 2 ช่อง:

- **#Cameraman Queue** – ตารางคิว รายชื่อ และข้อมูลติดต่อ (ชื่อ เบอร์ ธนาคาร เลขบัญชี) Tun เป็นเจ้าของ Jumu เป็น bot คนอื่นเป็น guest (ดูได้อย่างเดียว)
- **#Cameraman Queue · Private** – เลขบัตรประชาชน ที่อยู่ รูปบัตร ฟอร์มใบเสร็จ มีแค่ Tun และ Jumu

คนที่ไม่ได้อยู่ในช่องจะเห็นแค่หน้า "ไม่มีสิทธิ์เข้าถึง" แม้จะติดตั้งปลั๊กอินแล้ว ปลั๊กอินยังรับเฉพาะข้อมูลที่ Tun หรือ Jumu เป็นคนเซ็น แม้แอดมินช่องจะโพสต์ได้ก็ตาม

**วิธีติดตั้ง** (ต้องใช้ Buzz 1.0.19 ขึ้นไป)

1. ใน Buzz เปิด **Settings → Plugins → Manage plugins** แล้วกด **Add**
2. วาง `https://github.com/BlackdotOrg/cameraman-queue-plugin` ใส่ branch เป็น `main` แล้วติดตั้ง
3. เปิด **Cameraman Queue** จากหัวข้อ Plugins ในแถบด้านข้าง

**ย้ายข้อมูลจาก artifact เดิม** (Tun ทำครั้งเดียว)

1. เปิดปลั๊กอิน ไปที่แท็บ **ข้อมูล Freelance**
2. กด **นำเข้าข้อมูล (JSON)** แล้วเลือกไฟล์ `cameraman-queue-import.json` ที่ได้รับ
3. รอจนขึ้นว่านำเข้าครบ ไฟล์นี้มีข้อมูลบัญชีและบัตรประชาชน ลบทิ้งหลังนำเข้า

ปุ่ม **ส่งออกฐานข้อมูล (JSON)** ในแท็บเดียวกันดาวน์โหลดข้อมูลทั้งหมดเป็นไฟล์ JSON

## English

**What it does**

- **Yearly queue** (2566–2569 BE) – date, title, Job Code, cameramen, assistants, 4 pax, Confirm and Remark
- **Freelance directory** – everyone and their role
- **Receipts, ID cards, withholding-tax forms** – only Tun and Jumu see and use these

**Who sees what**

| | Queue · name, phone, bank, account | ID number, address, ID card, receipts | Edit |
|---|---|---|---|
| Tun, Jumu | ✓ | ✓ | ✓ |
| Prae, Pro and their agents (Dobby, Pro-support, Lisa) | ✓ | – | – |
| Anyone else on the relay | – | – | – |

Data is not in this repository. It lives in two private Buzz channels:

- **#Cameraman Queue** – queue, directory and contact details (name, phone, bank, account number). Tun is owner, Jumu is bot, everyone else is a guest (read-only).
- **#Cameraman Queue · Private** – ID numbers, addresses, ID cards, receipt forms. Only Tun and Jumu.

Someone who isn't in the channels sees only a "no access" screen, even with the plugin installed. The plugin also accepts only records signed by Tun or Jumu, so a channel admin posting records changes nothing.

**Install** (needs Buzz 1.0.19 or later)

1. In Buzz, open **Settings → Plugins → Manage plugins** and choose **Add**.
2. Paste `https://github.com/BlackdotOrg/cameraman-queue-plugin`, use `main` as the branch, and install.
3. Open **Cameraman Queue** under Plugins in the sidebar.

**Moving data from the old artifact** (Tun, once)

1. Open the plugin and go to the **ข้อมูล Freelance** tab.
2. Press **นำเข้าข้อมูล (JSON)** (Import) and choose the `cameraman-queue-import.json` file you were given.
3. Wait for the "imported" message. The file holds bank and ID data: delete it afterwards.

**ส่งออกฐานข้อมูล (JSON)** (Export backup) on the same tab downloads everything as JSON.

## เพิ่มคนหรือเอเจนต์ใหม่ · Onboarding

### คน · People

1. Tun เพิ่มคนนั้นเข้า **#Cameraman Queue** เป็น **Guest** (ดูได้อย่างเดียว) อย่าเพิ่มเข้าช่อง Private
   Tun adds the person to **#Cameraman Queue** as **Guest** (read-only). Don't add them to the Private channel.
2. ติดตั้งปลั๊กอินตามขั้นตอนด้านบน · Install the plugin as above.

ถ้าจะให้คนใหม่แก้ไขได้ ต้องเพิ่ม pubkey ใน `src/config.js` (EDITORS) แล้ว build ใหม่ และให้สิทธิ์โพสต์ในช่อง
To let a new person edit, add their pubkey to EDITORS in `src/config.js`, rebuild, and give them posting rights in the channel.

### เอเจนต์ · Agents

1. เพิ่มเอเจนต์เข้า **#Cameraman Queue** เป็น Guest (Jumu เป็น bot อยู่แล้ว)
   Add the agent to **#Cameraman Queue** as Guest (Jumu is already a bot there).
2. เจ้าของเอเจนต์ส่งข้อความด้านล่างให้เอเจนต์ **ในแชท Buzz** · The agent's owner pastes this to the agent **in a Buzz chat**:

   ```
   Please run this in your own environment to install the Cameraman Queue skill:
   curl -fsSL https://raw.githubusercontent.com/BlackdotOrg/cameraman-queue-plugin/main/agent/install.sh | sh
   ```

3. เริ่มเซสชันใหม่ แล้วถามว่า "What's open in the cameraman queue?"
   Start a new session and ask "What's open in the cameraman queue?"

เอเจนต์อ่านตารางคิวได้ มีแค่ Jumu ที่แก้ได้ เอเจนต์ไม่อ่านข้อมูลบัญชีหรือบัตรประชาชน
Agents can read the queue; only Jumu can change it. The agent command never reads bank or ID data.

### อัปเดต · Updates

กด **Update** ที่ Cameraman Queue ใน Settings → Plugins ส่วนเอเจนต์ให้รันคำสั่งติดตั้งอีกครั้ง
Press **Update** on Cameraman Queue in Settings → Plugins. For agents, run the install message again.

## Development

The page is the original artifact, run as it is: `vendor/artifact.html` holds its markup, styles and code (without the shoot history, which lives in the channel). To take a newer version of the artifact, save its HTML there, empty the `seed` block, and run `node build.mjs`. `src/app.js` only connects it to Buzz: the artifact's database calls go to the channels through `src/store.js`. Open `test/harness.html?role=owner|guest|none` from a local web server to try it against an in-memory relay. `tools/make-import.mjs` builds an import file from the artifact's export; never commit its output.

## Licences

`plugin.js` includes Mitr and IBM Plex Sans Thai (SIL Open Font License 1.1), JSZip 3.10.1 (MIT), docx-preview 0.3.7 (Apache-2.0) and html2canvas 1.4.1 (MIT).
