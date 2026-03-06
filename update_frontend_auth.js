const fs = require('fs');

function injectGlobal401Check(filePath, logoutPath) {
    let content = fs.readFileSync(filePath, 'utf8');

    // Make sure we have useRouter
    if (!content.includes("import { useRouter") && !content.includes("import {useRouter")) {
        console.log(`Adding useRouter to ${filePath}`);
        content = content.replace(/import \{/, "import { useRouter } from 'next/navigation';\nimport {");
    }

    // Insert useEffect for global fetch monkeypatching to catch 401s instantly
    const useEffectInjection = `
    // Global 401 Interceptor for Immediate Logout
    useEffect(() => {
        if (isLoginPage) return;
        
        const originalFetch = window.fetch;
        window.fetch = async (...args) => {
            const response = await originalFetch(...args);
            if (response.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                // Use window.location for a hard redirect to clear all contexts
                window.location.href = '${logoutPath}';
            }
            return response;
        };

        return () => {
            window.fetch = originalFetch;
        };
    }, [isLoginPage]);
`;

    // Try to find a good place to inject within the component
    // Typically after const [isMobileMenuOpen, ...] or inside the component function
    if (!content.includes("Global 401 Interceptor")) {
        // Find the end of the state declarations inside the layout component
        content = content.replace(/(const \[notificationCount,.*?\] = useState\(0\);)/, `$1\n${useEffectInjection}`);
        
        // Alternative hook points if the above didn't match:
        if (!content.includes("Global 401 Interceptor")) {
             content = content.replace(/(const isUpgradePage = pathname === '\/portal\/subscription';)/, `$1\n    const isLoginPage = false;\n${useEffectInjection}`);
        }
    }

    fs.writeFileSync(filePath, content);
    console.log(`Injected 401 interceptor into ${filePath}`);
}

injectGlobal401Check('apps/sales-panel/src/app/sales/layout.tsx', '/sales/login');
injectGlobal401Check('apps/admin-panel/src/app/admin/layout.tsx', '/admin/login');
injectGlobal401Check('apps/vmbillx/src/app/portal/layout.tsx', '/auth/login');
