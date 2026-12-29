/** The product name. The header, page title, meta tags and structured data all read it from here. */
export const APP_NAME = "Service Ticket & Quote Triage AI";
/** Shorter form of the same name, used in the page title and sharing tags. */
export const APP_SHORT_NAME = APP_NAME.replace(" & Quote", "");
/** Plain-language form used at the start of descriptions. */
export const APP_PLAIN_NAME = APP_SHORT_NAME.charAt(0) + APP_SHORT_NAME.slice(1, -2).toLowerCase() + APP_SHORT_NAME.slice(-2);
/** Name shown under the icon when someone saves this site to a home screen. */
export const HOME_SCREEN_NAME = "Triage";
