# Chrome Web Store listing text

Copy each block into the matching dashboard field.

## Name and summary

Taken from `manifest.json`, not editable in the dashboard.

- Name: JSONDeveloper — JSON Viewer & Formatter
- Summary: Format JSON responses into a readable tree. Filter with JSONPath, generate TypeScript or Zod, and compare JSON side by side.

## Store listing tab

Category: Developer Tools
Language: English
Homepage URL: https://jsondeveloper.com/extension
Support URL: https://jsondeveloper.com/contact

### Detailed description

JSONDeveloper turns raw JSON responses into a clear, collapsible tree as soon as you open them in Chrome.

Open an API endpoint or any URL that returns JSON, and the plain text is replaced with a formatted view. Normal web pages are left alone.

READ
• Collapsible tree and formatted raw views
• Expand all, collapse all and keyboard navigation
• Copy or download the formatted JSON

FILTER
• Search any word in keys and values
• Use paths such as $.products[?(@.price < 50)].name
• New to paths? Pick an example made from your own data, accept suggestions as you type, or fill in a short form that writes the path for you

GENERATE CODE
• TypeScript interfaces from the current response
• Zod schemas with inferred types

COMPARE
• Paste another JSON document and see changes side by side
• Key order is ignored, and list items are lined up so one insertion does not mark everything after it as changed

MAKE IT YOURS
• Five themes: Midnight Teal, Light Clean, VS Code Dark, Dracula and High Contrast
• Adjustable font and text size
• Turn automatic formatting on or off from the toolbar popup

PRIVATE
• JSON is processed on your device and never sent to a server
• No account, no analytics and no browsing history collection

You can also open a response in the JSONDeveloper web editor with one click. The data is passed directly to the editor tab in your browser.

Why does Chrome say it can read data on all websites? JSON can be served from any address, so the extension checks each page you open to see whether it is a JSON document. If it is not, the extension stops immediately.

## Privacy tab

### Single purpose

Display JSON documents opened in the browser in a readable form, with tools to search, convert and compare that JSON.

### Justification: storage

Saves the user's display preferences (theme, font, text size and automatic formatting). It also briefly holds a JSON document when the user chooses to open it in the JSONDeveloper web editor. That copy is deleted when the editor tab receives it.

### Justification: host permission

The extension has no host_permissions entry. Its content script runs on http and https pages because JSON can be served from any address. The script first checks whether the page's content type is application/json and exits immediately if it is not. JSON is processed locally and is never sent to a server. A second script runs only on https://jsondeveloper.com/visualizer and passes JSON to the editor when the user requests it.

### Remote code

No, I am not using remote code.

(If asked for a reason: All JavaScript is included in the package. The extension loads its own bundled modules with import() and does not use eval or external scripts.)

### Privacy policy URL

https://jsondeveloper.com/privacy

## Test instructions tab (optional)

No account is needed. Open https://api.github.com/repos/vercel/next.js in a tab. The formatted viewer appears automatically. Use the Filter, Code and Diff buttons in the toolbar to try each tool. For Diff, paste any JSON and select Compare.
