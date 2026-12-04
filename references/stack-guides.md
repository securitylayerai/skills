# Stack guides — routes, sinks, and idioms per stack

Per-stack orientation for phases 1 and 2: how to enumerate entry points, where the
dangerous sinks live, what correct authorization looks like. When a construct here is
unfamiliar, learn it before judging code that uses it.

## JavaScript / TypeScript

**Route discovery:** Express/Koa/Fastify (`app.get(`, `router.post(`, decorators
in Nest `@Controller`/`@Get`), Next.js (`app/**/route.ts`, `pages/api/**`,
`middleware.ts`, rewrites in config), Remix/React Router (flat files under
`app/routes/`: dots as separators, `$param`, `_index`, leading `_` pathless layout,
trailing `_` layout skip; folder `route.tsx` equals dotted file), Hono, GraphQL
resolvers, socket.io `.on(`, BullMQ `new Worker(`, cron entries.

**Authz idioms:** scoped queries (`db.select().from(t).where(and(eq(t.id, id),
eq(t.userId, auth.user.id)))`), session/identity resolved once per request in
middleware; ownership at the query layer, never trust `req.body.userId`.

**Sinks:** `child_process.exec/execSync` (string command), `eval`, `new Function`,
`setTimeout("str")`, `vm.runIn*`, dynamic `require`/`import` of user strings;
`fs.*` with user paths; `fetch(url)` with user URLs; SQL: `sql.raw`,
`sql` template with `raw()` fragments, string-concatenated queries, ORM
`.query("... " + x)`; prototype pollution: deep merges (`lodash` `merge`/`set`,
`Object.assign` chains) and `JSON.parse` bodies reaching them (`__proto__`,
`constructor` keys); XSS: `dangerouslySetInnerHTML`, `innerHTML`, `document.write`;
JWT: `jwt.verify` without `algorithms`; randomness: `Math.random` for tokens;
TLS-off: `rejectUnauthorized: false`, `NODE_TLS_REJECT_UNAUTHORIZED`.

**Frontend:** client vs server code split conventions (server-only files, import
boundaries) decide secret exposure — a secret imported into client code ships in the
bundle; source maps (`*.map`) in production.

## Ruby / Rails

**Route discovery:** `rails routes` (or read `config/routes.rb`); controllers under
`app/controllers`; `before_action` filters with `only:`/`except:` are auth coverage;
`config/initializers/*` for middleware.

**Authz idioms:** `current_user.things.find(params[:id])` (scoped), `has_access?`
helpers, `cancancan`/`pundit` policies. Mass assignment: `params.permit(...)`
allowlists — `update(params)` without permit is the hole.

**Sinks:** `system`, backticks, `popen`, `IO.popen`; `eval`, `send`/`public_send`
with user strings, `constantize`; `ERB.new(user_input).result` (SSTI), template
auto-escape opt-outs: `raw`, `html_safe`, `<%==` (values that were "already JSON"
need `json_escape(v.to_json)`); `YAML.load` (use `safe_load`), `Marshal.load`,
`Oj.load` modes; `open-uri` (`open(url)` — SSRF); AR: `.where("... #{x}")`,
`.order(params[:sort])`, `.group`, `.find_by_sql`, `Arel.sql`; files:
`File.read/send_file` with user paths; `redirect_to(user_value)`.

**Framework traps:** `skip_before_action :verify_authenticity_token`; `protect_from_forgery`
skipping `.json`; `_method` param honored on form POSTs; session cookie config in
initializers; `config.force_ssl`.

## Python

**Route discovery:** Django (`urls.py` `path()`/`re_path()`, DRF `routers`,
viewsets), Flask (`@app.route`, blueprints), FastAPI (`@app.get` decorators,
routers). Admin surfaces: Django `/admin/`, DRF browsable API.

**Authz idioms:** `Model.objects.filter(user=request.user)` (scoped querysets —
never `get(pk=...)` unscoped), `get_object_or_404(QuerySet, pk=...)` with a scoped
queryset, DRF `permission_classes`, `has_object_permission`.

**Sinks:** `eval`, `exec`, `compile`; `os.system`, `subprocess` with `shell=True`
or string commands; `pickle.loads`, `yaml.load` (use `safe_load`); SQL: raw
cursors, `.extra(where=...)`, `text(f"...{x}")` without bind params; files:
`open(user_path)`, `send_file` (safe: `send_from_directory`); templates: Django/Jinja
auto-escape by default — opt-outs `|safe`, `mark_safe`, `autoescape=False`,
`render_template_string`; `redirect(user_value)`; `requests.get(url)` with user
URLs; randomness: `random` for tokens (use `secrets`); config: `DEBUG=True`,
`ALLOWED_HOSTS`.

## PHP / Laravel

**Route discovery:** `routes/*.php` files; controllers `app/Http/Controllers`;
middleware assignments in route groups or controllers.

**Authz idioms:** policies/gates, `Model::where('user_id', auth()->id())`,
`$request->validate([...])` rules; `$fillable` on models for mass assignment.

**Sinks:** `exec`, `system`, `shell_exec`, `passthru`, backticks; `eval`;
`unserialize` (POP chains); `include`/`require` with user paths; `file_get_contents`
with user URLs (also SSRF); Blade: `{{ }}` escapes, `{!! !!}` raw; DB: query
builder generally parameterized, `DB::raw`, `whereRaw` with interpolation are
the holes; uploads: `move_uploaded_file` with sanitized names; `serialize` in
session/cache drivers.

## Go

**Route discovery:** `net/http` (`http.HandleFunc`, `mux`), chi/gin/echo route
registrations, grpc service implementations (`func (s *Server) Method(ctx, req)`),
cron libraries.

**Authz idioms:** scoping in the query (`WHERE id = ? AND user_id = ?`), auth via
middleware or context; check the middleware sets identity the handler actually reads.

**Sinks:** `exec.Command` with `sh -c` and concatenated strings (safe: separate
argv args); `html/template` auto-escapes, `text/template` does not; SQL: database/sql
parameterizes naturally — `fmt.Sprintf` into query strings is the hole; files:
`os.Open`, `filepath.Join` with user input (also `..` survives Join in middle
positions); randomness: `math/rand` for tokens (use `crypto/rand`); races: check
mutex/atomicity around check-then-act; `unsafe`, `reflect` on user data.

## Java / Spring (and Kotlin)

**Route discovery:** `@RequestMapping`/`@GetMapping` annotations on `@Controller`/
`@RestController`, `@PathVariable`/`@RequestParam`, Spring Security
`filterChain`/`authorizeHttpRequests` matchers (order matters: first match wins).

**Authz idioms:** method security (`@PreAuthorize("#ownerId ==
authentication.principal.id")`), repository query scoping, `@PostAuthorize`
ownership checks.

**Sinks:** `Runtime.exec`, `ProcessBuilder` with string commands; SpEL with user
input (`parseExpression`, `@Value` dynamic); deserialization: `ObjectInputStream`,
Jackson polymorphic `@JsonTypeInfo`, XStream; SQL: MyBatis `${}` (injection) vs
`#{}` (bound), JPA `@Query` with concatenation; SSTI: Freemarker/Velocity with user
templates; files: `new File(userPath)`, `Files.read`; actuator endpoints
(`/actuator/*`) — exposure is config; CSRF disabled in Security config; JSP scriptlets
(`<%= %>`) vs JSTL (escaped).

## C# / .NET

**Route discovery:** attribute routing (`[Route]`, `[HttpGet]`), `MapControllerRoute`,
minimal APIs (`MapGet/MapPost`), `[Authorize]`/`[AllowAnonymous]` attributes and
policy configurations.

**Sinks:** `Process.Start`; deserialization: `BinaryFormatter` (dangerous),
`Json.NET` with `TypeNameHandling`; SQL: EF Core LINQ translates safely —
`FromSql`/`ExecuteSql` with interpolation is the hole, `SqlCommand` string
concatenation; Razor: `@` escapes, `@Html.Raw` doesn't; files: `Path.Combine`
with user input (`..` survives in middle segments); randomness: `Random` for tokens
(use `RandomNumberGenerator`); ReDoS: `Regex` without `MatchTimeout`.

## GraphQL (any stack)

**Discovery:** introspection query (off in prod?), schema files, persisted-query
registries. **Checks:** field-level authz in resolvers (not just operation-level —
relations are IDOR paths), depth/complexity limits, pagination caps, error shapes,
mutations with the two-account matrix, batching abuse (N operations per request as
brute-force/limit bypass), subscriptions auth per event.

## gRPC / RPC / queues

**Discovery:** proto/service definitions, reflection service (off in prod?), queue
consumer registrations. **Checks:** auth via interceptors must cover **every**
method (a method added without the interceptor is unauthenticated), message size
limits, reflection exposure, consumer-side scoping of producer-supplied fields.

## Cross-cutting, all stacks

- **Server vs client split:** find the convention (file suffixes, import
  boundaries, build entries) — secrets on the wrong side ship to browsers.
- **Env/config:** every security-relevant conditional — who sets it, in every
  environment (`specs/02`).
- **"The framework handles it":** verify for *this* route — conventions have
  exceptions per content-type, method, or filter list (`specs/06`, `specs/07`).
- **Multi-stack repos:** run each stack's section; findings compare within their
  stack's idioms, not across.
