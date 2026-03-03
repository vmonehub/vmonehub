# VMBillX – Layout & Scroll Debugging Checklist

## 1. Global Scroll Safety

Ensure globals.css contains:

```css
html,
body {
  height: 100%;
  min-height: 100%;
  margin: 0;
  overflow-x: hidden;
}

body {
  overflow-y: auto;
}

html {
  scrollbar-gutter: stable;
}
```

---

## 2. Root Layout Structure (Required)

Use this pattern in layout.tsx:

```tsx
<body className="min-h-screen overflow-x-hidden antialiased">
  <div className="min-h-screen w-full flex flex-col">
    <main className="flex-1 w-full overflow-auto">
      {children}
    </main>
  </div>
</body>
```

Never allow:
- `h-screen` on root container
- `overflow-hidden` on body
- fixed full-height wrappers without scroll handling

---

## 3. Check for Scroll Locking Components

Search entire project for:

```
document.body.style.overflow
overflow-hidden
position: fixed
```

If found:
- Always restore overflow on cleanup
- Never lock scroll globally unless modal is open

Correct modal pattern:

```tsx
useEffect(() => {
  document.body.style.overflow = "hidden";
  return () => {
    document.body.style.overflow = "auto";
  };
}, []);
```

---

## 4. Windows-Specific Issues

Test:

```javascript
getComputedStyle(document.body).overflow
getComputedStyle(document.documentElement).overflow
```

Must return:
`auto`

If "hidden" → scroll locked.

---

## 5. Layout Anti-Patterns to Avoid

❌ `h-screen` inside pages  
❌ `min-h-screen` combined with `overflow-hidden`  
❌ Nested `fixed` containers  
❌ `100vh` inside mobile Safari  

Use:
`min-h-screen`
`flex flex-col`
`flex-1 overflow-auto`

---

## 6. Page-Level Scroll Rule

Every page wrapper should be:

```tsx
<div className="flex-1 overflow-auto p-4 md:p-6">
```

Never:

```tsx
<div className="h-screen overflow-hidden">
```

---

## 7. Cross-Device Test Matrix

Test on:

- Mac Chrome (100%)
- Windows Chrome (100%)
- Windows Chrome (90%)
- Mac Safari
- Mobile Chrome
- Mobile Safari

Verify:
✔ Page scroll works  
✔ Modal scroll works  
✔ No horizontal scroll  
✔ No scroll freeze  

---

## 8. Production Build Test

Always test after build:

```bash
rm -rf .next
npm run build
pm2 restart vmbillx-web
```
