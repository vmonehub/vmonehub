# VMBillX SaaS Layout Architecture (Production Standard)

## 1. Core Layout Philosophy

Root Layout:
- Only responsible for theme + providers
- Never controls scroll

App Shell:
- Sidebar
- Header
- Main Scroll Container

Scroll must exist ONLY inside main container.

---

## 2. Production Layout Template

layout.tsx

```tsx
<body className="min-h-screen overflow-x-hidden antialiased">
  <div className="flex min-h-screen w-full">

    <!-- Sidebar -->
    <aside className="w-64 hidden md:block">
      Sidebar
    </aside>

    <!-- Main Area -->
    <div className="flex flex-col flex-1">

      <!-- Header -->
      <header className="h-16 border-b">
        Header
      </header>

      <!-- Scroll Area -->
      <main className="flex-1 overflow-auto p-4 md:p-6">
        {children}
      </main>

    </div>

  </div>
</body>
```

---

## 3. Modal Architecture

Modal must:
- Use fixed inset-0
- Lock scroll temporarily
- Restore on cleanup

Never leave body locked.

---

## 4. Page Pattern Standard

Each page must start with:

```tsx
<div className="space-y-6">
```

No page should:
- Use `h-screen`
- Use `overflow-hidden`
- Control global scroll

---

## 5. Performance Safeguards

✔ No layout thrashing  
✔ Avoid forced reflow  
✔ Use `flex-1` instead of height hacks  
✔ Avoid `100vh` on mobile  

---

## 6. Windows Stability Rules

Always include:

```css
html {
  scrollbar-gutter: stable;
}

body {
  overflow-y: auto;
}
```

---

## 7. CI Guard Rule

Add Playwright scroll test to CI pipeline.
Fail build if scroll is broken.
