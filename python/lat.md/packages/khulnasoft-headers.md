# khulnasoft-headers

Context-local store for the current request's Khulnasoft headers, plus IP and geolocation helpers that read them.

Lives in [[src/khulnasoft-headers]] and is exposed as [[src/khulnasoft-headers/khulnasoft/headers/__init__.py|khulnasoft.headers]]. It has no dependencies, so every other package can depend on it.

## Header store

One context variable holds the request headers, so a framework registers them once and every helper sees them.

[[src/khulnasoft-headers/khulnasoft/headers/__init__.py#set_headers]] and [[src/khulnasoft-headers/khulnasoft/headers/__init__.py#get_headers]] read and write the store. Because it is a `ContextVar`, concurrent requests on different tasks or threads never see each other's headers. [[khulnasoft-oidc]] reads `x-khulnasoft-oidc-token` from it, [[khulnasoft-passport]] reads the Passport header and cookie from it, and [[khulnasoft-cache]] exposes the same store through its own context helpers.

[[src/khulnasoft-headers/khulnasoft/headers/__init__.py#headers_from_asgi_scope]] and [[src/khulnasoft-headers/khulnasoft/headers/__init__.py#headers_from_wsgi_environ]] convert framework-native requests into the mapping the store expects.

## Geolocation and IP

Request metadata helpers decode the headers Khulnasoft's edge adds, matching the TypeScript SDK's names and behavior.

[[src/khulnasoft-headers/khulnasoft/headers/__init__.py#geolocation]] returns city, country, flag emoji, region, coordinates, and postal code. The city is URL-decoded, and the Khulnasoft region is derived from the `x-khulnasoft-id` request ID. [[src/khulnasoft-headers/khulnasoft/headers/__init__.py#ip_address]] reads `x-real-ip`. Both accept a request object or a plain header mapping.
