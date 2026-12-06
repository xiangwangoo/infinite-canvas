export const agnesDevTarget = "https://apihub.agnes-ai.com";
const pathPattern = "/(?:v1/(?:models|chat/completions|images/generations|videos)|agnesapi)";
const path = new RegExp(`^${pathPattern}$`);
export const agnesDevPrefix = "/__agnes";
export const agnesDevProxyMatch = `^${agnesDevPrefix}${pathPattern}(?:[?]|$)`;

export function mapAgnesDevUrl(value: string) {
    if (!value.startsWith(`${agnesDevTarget}/`)) return;
    const url = new URL(value);
    if (url.origin === agnesDevTarget && path.test(url.pathname)) return `${agnesDevPrefix}${url.pathname}${url.search}`;
}
