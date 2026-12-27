# بسمار | Bismar

منصة ألعاب جماعية لحظية بالعربية (RTL) مبنية بأسلوب Serverless بالكامل:

- `Next.js 16` (App Router) + `React 19` + `TypeScript`
- `Tailwind CSS v4`
- `Firebase Realtime Database` (بدون Cloud Functions)
- منطق اللعب Client-Side Authoritative مع معاملات `runTransaction`
- جاهزة للنشر على `Vercel`

## الألعاب الثلاث

| اللعبة | المسار | حالة البيانات | الملاحظات |
|---|---|---|---|
| **كود نيمز** | `/` و `/codenames/[roomId]` | `rooms/{5 digits}` | 2-4 فرق، لوحة 5×5 حتى 6×9، تلميحات، كارت Control قاتل، إقصاء فرق، مؤقّت مع إيقاف، اختيار جماعي من المحققين |
| **بليتز** | `/blitz/[roomId]` | `blitzRooms/{code}` | سباق نقر على الكلمات الصحيحة، 34 فئة، خصم نقطة على الخطأ، جولات تلقائية، مؤقّت يديره المضيف |
| **صراع الأعضاء** | `/clash/[roomId]` | `clashRooms/{code}` | لعبة أدوار بأوراق (هجمات/علاجات/تكتيك/حصانة)، 7 أعضاء ×2 HP، نافذة مقاطعة 5 ثوانٍ، زومبي عند فقدان الأعضاء، **ومكالمة صوتية WebRTC** عبر Firebase signaling |

## التشغيل المحلي

1. انسخ ملف البيئة:
   ```bash
   cp .env.example .env.local
   ```
2. املأ قيم Firebase العامة داخل `.env.local`.
3. شغّل التطبيق:
   ```bash
   npm install
   npm run dev
   ```
4. افتح `http://localhost:3000`.

## إعداد Firebase والقواعد الأمنية

المشروع يستخدم `database.rules.json` كقواعد صارمة للتحقق من شكل كل غرفة ورفض أي حقول غير معروفة:

- كل كتابة تمر عبر `.validate` تتحقق من الأنواع والأطوال والقيم المسموحة (الفرق، المراحل، النقاط، الأعضاء، الأوراق، السجلات...).
- `$other: { ".validate": false }` يمنع أي مفتاح غير مُعرَّف في شجرة الغرفة أو اللاعب أو الورقة.
- `blitzRooms` و `clashRooms` كانت مفتوحة تماماً، والآن لها نفس مستوى التحقق.

نشر القواعد:

```bash
npx firebase-tools deploy --only database --project bismar-1ee49
```

أو انسخ محتوى `database.rules.json` يدوياً إلى Firebase Console ← Realtime Database ← Rules.

> **تنبيه:** القواعد لا تتحقق من هوية اللاعب (لا يوجد Firebase Auth)، لأن اللعبة Client-Authoritative. الحماية من الغش تتطلب لاحقاً Anonymous Auth + App Check أو نقل منطق الحسم إلى Cloud Functions.

## فحص المشروع

```bash
npx tsc --noEmit     # فحص الأنواع
npm run lint         # ESLint
npm run build        # بناء الإنتاج
```

## هيكل مهم

- `src/context/game-room-context.tsx`: الاشتراك اللحظي وأوامر غرفة كود نيمز.
- `src/hooks/use-blitz-room.ts`: منطق غرفة بليتز بالكامل (معاملات + مؤقّت المضيف).
- `src/hooks/use-clash-room.ts`: منطق صراع الأعضاء (الدور، الأوراق، المقاطعة، الزومبي).
- `src/hooks/use-clash-voice.ts`: اتصالات WebRTC الصوتية عبر Firebase signaling.
- `src/lib/firebase.ts`: تهيئة Firebase + `requireRealtimeDatabase` برسالة عربية واضحة عند نقص الإعدادات.
- `src/lib/player-session.ts`: مفاتيح `localStorage` المستقلة لكل لعبة (جلسة + إحصائيات) مع ترحيل هوية اللاعب القديمة.
- `src/lib/game.ts`: توليد اللوحة وكود الغرفة وتطبيع بيانات Firebase.
- `src/types/game.ts` و `src/types/organClash.ts`: أنواع البيانات.
- `database.rules.json`: قواعد Realtime Database وتحققاتها.
