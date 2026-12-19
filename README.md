# HealthLab — Diagnostic Lab Management System

## Backend database and authentication setup

For a **fresh local database**, run these SQL files in order against SQL Server:

1. `Backend/WebAPI/Database/CreateHealthLabDB.sql`
2. `Backend/WebAPI/Database/HealthLabDB_Schema.sql`
3. `Backend/WebAPI/Database/HealthLabDB_StoredProcedures.sql`

For an existing database, run `Backend/WebAPI/Database/HealthLabDB_Upgrade.sql` followed by `Backend/WebAPI/Database/HealthLabDB_StoredProcedures.sql`. The upgrade adds the invoice sequence, inventory role, main branch (if missing), and unique-email constraint; it refuses to add the constraint if duplicate email addresses need cleanup. `HealthLabDB_Schema.sql` drops and recreates the schema tables; do not rerun it against a database containing data. The stored-procedure script uses `CREATE OR ALTER` and can be reapplied for procedure updates.

Configure the API connection string and secrets outside source control. The API requires `Jwt__SigningKey` with at least 32 characters. To create the first administrator, configure a one-time `Bootstrap__ProvisioningKey`, then call `POST /api/v1/auth/bootstrap-admin` with `X-Bootstrap-Key`; after the first Super Administrator is created, the database procedure will refuse another bootstrap. Remove the bootstrap secret after setup. Public `POST /api/v1/auth/register` creates a Patient-role account only.

Authenticated CRUD is available under `/api/v1/models/{model}`. `GET /api/v1/models` lists supported names. Sensitive workflow actions use stored-procedure endpoints under `/api/v1` (patient search/create, order registration/tests, specimen collection/receipt/rejection, result verification, report authorization/release, invoice/payment, inventory, dashboard, audit logs). Supply the JWT as `Authorization: Bearer <token>`. Branch IDs and actor IDs are taken from the signed token, not request payloads.

HealthLab is a complete diagnostic laboratory management system for patients, physicians, laboratory staff, administrators, and finance teams. It provides end-to-end workflows from test registration and specimen collection through reporting, billing, and AI-assisted clinical insights.

> Medical AI in this system is decision support only. It must not replace a licensed clinician or make autonomous diagnoses.

## 1. Technology Stack

| Area              | Technology                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------- |
| Frontend          | Angular 22, TypeScript, RxJS                                                             |
| Backend           | ASP.NET Core 10 Web API, Minimal/Controller APIs                                         |
| Database          | Microsoft SQL Server                                                                     |
| ORM               | Entity Framework Core 10                                                                 |
| Authentication    | ASP.NET Core Identity or OpenID Connect + JWT                                            |
| Authorization     | Role-based and permission-based access control (RBAC)                                    |
| Real-time updates | SignalR                                                                                  |
| AI                | Azure OpenAI/Azure AI Foundry, Azure Document Intelligence, or configurable LLM provider |
| Background jobs   | ASP.NET Core hosted services; Hangfire recommended                                       |
| Documents         | PDF generation, signed report storage, audit-safe object storage                         |
| Logging           | Serilog + Application Insights or centralized logging                                    |
| API documentation | OpenAPI/Swagger                                                                          |
| Testing           | xUnit/NUnit, Vitest, Angular TestBed                                                     |
| Deployment        | Docker, Azure App Service/Container Apps, Azure SQL or SQL Server                        |

## 2. System Architecture

```text
Angular SPA
  ├── Auth and session management
  ├── Patient and registration portals
  ├── Test catalog and order entry
  ├── Laboratory workflow screens
  ├── Reporting and billing screens
  └── AI review and dashboards
        │ HTTPS/JSON
        ▼
ASP.NET Core 10 API
  ├── Controllers and API contracts
  ├── Authentication and JWT validation
  ├── Permission and role authorization
  ├── Application services and validation
  ├── Domain services and state machines
  ├── EF Core repository/unit-of-work layer
  ├── Document/report generation
  ├── SignalR notifications
  └── Hangfire scheduled/background jobs
        ├──────────────┬──────────────┬───────────────┐
        ▼              ▼              ▼               ▼
  SQL Server      Blob Storage    AI Service       Message/Cache
  (system of       (reports,      (summaries,      (Redis optional,
   record)          documents)    extraction)       notifications)
```

### Recommended solution structure

```text
HealthLab/
├── Backend/
│   └── WebAPI/
│       └── WebAPI/
│           ├── Controllers/
│           ├── Models/
│           ├── Entities/
│           ├── Data/
│           ├── Services/
│           ├── DTOs/
│           ├── Middleware/
│           ├── Validators/
│           ├── BackgroundJobs/
│           ├── Hubs/
│           └── AI/
└── Frontend/
    └── WebUI/
        └── src/app/
            ├── core/
            ├── shared/
            ├── features/
            │   ├── auth/
            │   ├── patients/
            │   ├── orders/
            │   ├── specimens/
            │   ├── tests/
            │   ├── results/
            │   ├── reports/
            │   ├── billing/
            │   ├── inventory/
            │   ├── users/
            │   ├── audit/
            │   └── ai-assistant/
            └── layouts/
```

## 3. RBAC and Permissions

Use claims plus permission strings, not only role names. This allows administrators to assign permissions without changing application code.

### Roles

| Role                | Responsibilities                                      |
| ------------------- | ----------------------------------------------------- |
| Super Administrator | Tenancy and system-wide configuration                 |
| Lab Administrator   | Users, test catalog, prices, equipment, and policies  |
| Receptionist        | Patient registration and order entry                  |
| Phlebotomist        | Specimen collection and chain of custody              |
| Lab Technician      | Run tests and enter verified technical values         |
| Pathologist         | Clinical review, interpretation, and authorization    |
| Billing Officer     | Invoices, payments, discounts, and refunds            |
| Physician           | Create and view orders and reports                    |
| Patient             | View own reports, invoices, and appointment details   |
| Inventory Manager   | Reagents, consumables, stock, and supplier data       |
| Auditor             | Read-only access to audit logs and compliance reports |

### Example permissions

- `patients.view`, `patients.create`, `patients.update`, `patients.merge`
- `orders.create`, `orders.cancel`, `orders.view`, `orders.modify`
- `specimens.collect`, `specimens.receive`, `specimens.reject`, `specimens.track`
- `results.enter`, `results.edit`, `results.verify`, `results.authorize`
- `reports.view`, `reports.generate`, `reports.release`, `reports.print`
- `billing.view`, `billing.create`, `billing.adjust`, `billing.refund`
- `inventory.manage`, `equipment.manage`, `users.manage`
- `audit.view`, `configuration.manage`, `ai.review`

A role can contain many permissions. Critical actions require both authentication and a permission claim. Implement authorization policies such as `CanVerifyResults` and `CanReleaseReports` rather than hard-coding role checks in controllers.

## 4. Core Modules

### Patient management

- Registration, demographics, identifiers, emergency contacts, and consent
- Patient search, duplicate detection, merging, and audit history
- Referrals and external physician management

### Test catalog

- Test, panel, profile, specimen, method, turnaround time, and price definitions
- Reference ranges by age, gender, and patient population
- Critical ranges and add-on test rules
- Sample stability and container requirements

### Order and registration

- Patient test selection
- Physician/clinic/referral information
- Barcode and accession number generation
- Marking urgent, fasting, and special handling requirements
- Test order approval and status history

### Specimen management

- Collection, labeling, transport, receipt, and rejection
- Barcode scanning and chain-of-custody events
- Split specimens and aliquot tracking
- Storage location and retention lifecycle

### Laboratory workflow and instruments

- Work queues by department or instrument
- Analyzer result import and data validation
- Manual result entry and result amendment
- Delta checks and critical result alerts
- Internal quality control and proficiency testing

### Reports

- Draft, technical verify, clinical review, authorize, and release states
- Interpretations, comments, attachments, and digital signatures
- PDF generation and secure report download
- Retest and amended/corrected report versions
- Report delivery to patient and referring physician

### Billing and insurance

- Estimate, invoice, payment, discounts, credit, and refunds
- Insurance eligibility and claims
- Department/branch-wise pricing
- Revenue, outstanding, and collection reports

### Inventory and equipment

- Reagents, consumables, suppliers, and purchase orders
- Batch/lot, expiry, opening stock, and stock movement
- Par levels and reorder alerts
- Instrument maintenance, calibration, and downtime logs

### Appointments and sample collection

- Home collection scheduling
- Collector assignment and route management
- Patient arrival and collection notifications

### Dashboards and analytics

- Daily registrations, completed tests, TAT, pending work, rejections, and revenue
- Branch, department, physician, and analyzer statistics
- Turnaround-time and quality-control trends

### Administration and audit

- Branches, departments, locations, and price lists
- User and role management
- Configuration, number formats, and notification templates
- Immutable audit trail for security and compliance-sensitive actions

## 5. AI-Powered Features

### AI use cases

1. **OCR and document extraction** — Extract patient details and physician orders from referrals or handwritten forms.
2. **Test suggestion** — Recommend likely add-on tests based on entered symptoms and clinical context.
3. **Abnormal result assistant** — Summarize trends and identify anomalies, but never auto-authorize results.
4. **Report drafting** — Generate structured draft impressions for clinician review.
5. **Critical-result triage** — Prioritize high-risk values and notify responsible personnel.
6. **Quality-control analytics** — Detect possible instrument drift or control-rule violations.
7. **Patient report simplification** — Produce a plain-language companion summary linked to the official report.
8. **Chat/knowledge assistant** — Answer operational or policy questions using approved laboratory documents.

### AI safety controls

- Require explicit clinician review for clinical suggestions.
- Store prompt, model version, retrieved context, output, reviewer, and decision.
- Never send unnecessary personally identifiable or protected health information.
- Use grounding with approved test catalogs and reference ranges.
- Add confidence and source citations to AI responses.
- Prevent AI output from changing results or report status directly.
- Support human override and complete audit logging.
- Use environment-specific model policies and retention settings.

## 6. Database Design

Primary keys should use `bigint`/`long` or UUID as project policy requires. Every table should include a tenant/branch scope and `CreatedAtUtc`, `CreatedBy`, `UpdatedAtUtc`, and `UpdatedBy` where appropriate.

### Core entities

| Entity               | Main fields                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| Branch               | Id, Name, Code, Address, TimeZone, IsActive                                                        |
| Department           | Id, BranchId, Name, Code, IsActive                                                                 |
| Role                 | Id, Name, Description, IsSystemRole                                                                |
| Permission           | Id, Name, Category, Description                                                                    |
| RolePermission       | RoleId, PermissionId                                                                               |
| User                 | Id, PersonId, UserName, PasswordHash, Status                                                       |
| Patient              | Id, MRN, FirstName, LastName, DateOfBirth, Gender, Phone, Email, AddressId                         |
| PatientIdentifier    | Id, PatientId, IdentifierType, IdentifierValue                                                     |
| Physician            | Id, Name, RegistrationNumber, Specialty, ClinicId                                                  |
| TestCatalog          | Id, Code, Name, DepartmentId, SpecimenTypeId, Method, TAT, Price                                   |
| TestPanelItem        | PanelTestId, ComponentTestId, DisplayOrder                                                         |
| TestReferenceRange   | Id, TestId, MinAge, MaxAge, Gender, MinValue, MaxValue, Unit, CriticalLow, CriticalHigh            |
| LabOrder             | Id, AccessNumber, PatientId, PhysicianId, BranchId, Status, Priority, OrderedAtUtc                 |
| LabOrderTest         | Id, LabOrderId, TestId, Status, Amount, Discount, DiscountReason                                   |
| Specimen             | Id, Barcode, LabOrderTestId, SpecimenTypeId, Status, CollectedAtUtc, ReceivedAtUtc, RejectedReason |
| SpecimenEvent        | Id, SpecimenId, EventType, EventAtUtc, LocationId, PerformedBy, Notes                              |
| TestResult           | Id, LabOrderTestId, ResultValue, Unit, Status, EnteredBy, VerifiedBy, AuthorizedBy, ResultAtUtc    |
| TestResultAttachment | Id, TestResultId, FileId, FileType, Description                                                    |
| Report               | Id, LabOrderId, Status, ReportNumber, Version, PDFObjectId, AuthorizedBy, ReleasedAtUtc            |
| ReportComment        | Id, ReportId, Type, Comment, AddedBy, AddedAtUtc                                                   |
| Invoice              | Id, LabOrderId, InvoiceNumber, SubTotal, Discount, Tax, Total, Status                              |
| Payment              | Id, InvoiceId, Method, Amount, Reference, PaidAtUtc                                                |
| InventoryItem        | Id, SKU, Name, ReagentType, ReorderLevel, Unit                                                     |
| StockBatch           | Id, InventoryItemId, LotNumber, Quantity, ExpiryDate, StorageLocationId                            |
| StockTransaction     | Id, StockBatchId, Type, Quantity, ReferenceType, ReferenceId, PerformedBy                          |
| Appointment          | Id, PatientId, BranchId, ScheduledAtUtc, CollectionType, CollectorUserId, Status                   |
| AuditLog             | Id, ActorUserId, Action, EntityType, EntityId, OldValue, NewValue, CorrelationId, AtUtc            |
| AiRequest            | Id, RequestType, EntityType, EntityId, ModelName, PromptHash, Output, Status, ReviewerId, Decision |

### Important relationships

- Patient 1—many LabOrders
- Physician 1—many LabOrders
- LabOrder 1—many LabOrderTests
- LabOrderTest 1—many Specimens
- LabOrderTest 1—many TestResults
- LabOrder 1—many Reports
- Invoice 1—many Payments
- InventoryItem 1—many StockBatches
- Role many—many Permission through RolePermission
- Report and test results retain version history

### Database rules

- Use SQL Server constraints and foreign keys; soft delete only where no audit/legal conflict exists.
- Store money using `decimal(18,2)` and quantities with a suitable precision.
- Store timestamps in UTC and convert to branch time zone in the UI.
- Add unique constraints for medical record numbers, accession numbers, barcodes, invoice numbers, and report numbers.
- Index patient names, MRN, accession/barcode, order status, result status, specimen status, and audit entity references.
- Prevent updates to released reports except by a versioned amendment workflow.
- Never delete clinical records; use status, void, or correction workflows.
- Use EF Core migrations and seed only configuration, roles, permissions, and non-production test data.

## 7. Status Workflows

### Order workflow

```text
Draft -> Registered -> Specimens Pending -> Collected -> Received
     -> In Process -> Verified -> Authorized -> Released
                        └-> Rejected -> Recollection Required
                        └-> Cancelled / On Hold
```

### Report workflow

```text
Draft -> Technical Verification -> Clinical Review -> Authorized -> Released
                         └-> Returned for Correction
Released -> Amended (new version)
```

### Permission separation

- The person entering a result should not necessarily be able to authorize it.
- Report authorization should require a role/permission and an electronic signature.
- Critical values require acknowledgment and notification history.
- Corrections should create a new immutable report version and retain the original.

## 8. API Design

Use versioned REST endpoints, for example:

```text
/api/v1/auth/login
/api/v1/patients
/api/v1/orders
/api/v1/orders/{id}/tests
/api/v1/specimens/{barcode}/receive
/api/v1/results/{id}/verify
/api/v1/reports/{id}/authorize
/api/v1/reports/{id}/release
/api/v1/billing/invoices
/api/v1/inventory/items
/api/v1/ai/result-review
/api/v1/audit-logs
```

Recommended response conventions:

- RFC 7807 problem details for errors
- Pagination and filtering for collections
- ETag or row version for update conflicts
- Correlation IDs for tracing
- DTOs instead of exposing EF entities
- Idempotency keys for payments and registration operations
- Cancellation tokens for API and database operations

## 9. Frontend Information Architecture

```text
Login
├── Dashboard
├── Patients
├── Orders
├── Specimens
├── Laboratory
│   ├── Work Queue
│   ├── Results
│   ├── Critical Alerts
│   └── Quality Control
├── Reports
├── Billing
├── Inventory
├── Appointments
├── AI Assistant
├── Administration
│   ├── Users
│   ├── Roles and Permissions
│   ├── Test Catalog
│   ├── Reference Ranges
│   ├── Equipment
│   └── Branches
└── Audit Logs
```

Use lazy-loaded Angular feature routes and route guards based on permissions. Shared components should include datatables, patient search, barcode displays, result grids, status timelines, PDF preview, and confirmation dialogs.

## 10. Implementation Steps

### Phase 1 — Foundation

1. Create solution/project structure and environments.
2. Configure EF Core, SQL Server, migrations, Serilog, OpenAPI, CORS, and Angular API proxy.
3. Implement centralized error handling, logging, validation, and correlation IDs.
4. Implement branch, department, user, role, permission, and authentication models.
5. Configure JWT claims and Angular route/HTTP interceptors.
6. Add seed data and initial migrations.

### Phase 2 — Master and patient modules

1. Build branch and department management.
2. Build user, role, and permission management.
3. Implement patient registration and search.
4. Implement physician and clinic management.
5. Implement test catalog, panels, specimen types, and reference ranges.

### Phase 3 — Order and specimen workflows

1. Implement order registration and accession numbering.
2. Add test selection, pricing, discounts, and urgency.
3. Generate barcode labels and specimen records.
4. Implement collection, receiving, rejection, and chain-of-custody events.
5. Build work queues and sample tracking.

### Phase 4 — Results and reports

1. Implement manual result entry and analyzer import.
2. Validate ranges, delta checks, and critical values.
3. Implement verify, authorize, release, and correction workflows.
4. Build versioned PDF report generation and secure delivery.
5. Add notifications through SignalR and email/SMS providers.

### Phase 5 — Billing and operations

1. Add invoices, insurance, discounts, payments, and refunds.
2. Implement inventory, stock lots, movements, and reorder alerts.
3. Add appointments and home collection scheduling.
4. Build operational dashboards and financial reports.

### Phase 6 — AI and integrations

1. Create a provider abstraction for AI services.
2. Implement OCR and referral extraction behind human review.
3. Add abnormal-result summaries and report-draft assistance.
4. Log AI requests and decisions separately from clinical records.
5. Build prompt tests, red-team tests, and human review metrics.

### Phase 7 — Security and compliance

1. Add rate limiting, secure headers, MFA, lockout, and secret rotation.
2. Encrypt sensitive data and protect file downloads.
3. Perform threat modeling and role/permission test matrices.
4. Add immutable audit events and monitoring alerts.
5. Complete backup, restore, and disaster recovery testing.

### Phase 8 — Production readiness

1. Write unit, integration, end-to-end, load, and accessibility tests.
2. Configure CI/CD and database migration deployment gates.
3. Containerize and configure production environments.
4. Execute UAT and regulatory/clinical validation.
5. Add support, runbooks, monitoring, and rollback procedures.

## 11. Security Requirements

- HTTPS only and secure authentication cookies or short-lived JWT access tokens
- Refresh-token rotation and server-side revocation
- CSRF protection for cookie authentication
- MFA for privileged users
- Row-level and branch-level tenant isolation
- Least-privilege database account
- Parameterized EF Core queries
- File type, size, and malware validation
- Secure signed URLs with short expiration
- Sensitive field encryption where mandated
- Secret storage in Azure Key Vault or an equivalent system
- Complete audit trail for viewing sensitive data and every clinical mutation
- Session timeout and account deactivation
- Data retention and deletion policies

## 12. Testing Strategy

- Backend unit tests for domain and authorization rules
- EF Core integration tests with SQL Server or Testcontainers
- API contract and OpenAPI tests
- Angular component and route guard tests
- Playwright end-to-end tests for critical workflows
- Security tests for RBAC and object-level authorization
- Test barcode, partial, rejected, amended, and corrected report flows
- Test AI provider outages and fallback behavior
- Load test order registration, result entry, report creation, and PDF generation
- Validate database migrations and rollback/restore procedures

## 13. Delivery Milestones

| Milestone | Outcome                                                  |
| --------- | -------------------------------------------------------- |
| M1        | Architecture, database schema, authentication, and CI/CD |
| M2        | Patient, user, role, test catalog, and order management  |
| M3        | Specimen chain of custody and laboratory work queue      |
| M4        | Result verification, reporting, and PDF generation       |
| M5        | Billing, inventory, appointments, dashboards             |
| M6        | AI features and instrument integration                   |
| M7        | Security, compliance, performance, UAT, and deployment   |

## 14. Deployment Configuration

The application should use separate Development, Staging, and Production configurations for:

- SQL Server connection strings
- AI provider endpoints and credentials
- Object storage
- Email/SMS providers
- Logging and telemetry
- Allowed CORS origins
- Feature flags
- Report signing certificates

Secrets must never be stored in source control or Angular configuration.

## 15. Repository, Service, Unit of Work, Dapper, and AutoMapper

Use a layered architecture so controllers remain thin and database technology is isolated from application behavior.

```text
Angular / HTTP Client
        ↓
Controller
        ↓
Application/Domain Service
        ↓
Unit of Work / Repository
        ↓
EF Core and/or Dapper
        ↓
Microsoft SQL Server
```

### 15.1 Folder structure

```text
Entities/
  Patient.cs
  LabOrder.cs

DTOs/
  Patients/
    PatientDto.cs
    CreatePatientRequest.cs
    UpdatePatientRequest.cs

Mappings/
  MappingProfile.cs

Data/
  HealthLabDbContext.cs

Repositories/
  Interfaces/
    IRepository.cs
    IPatientRepository.cs
    IPatientReadRepository.cs
  Implementations/
    Repository.cs
    PatientRepository.cs
    PatientReadRepository.cs
  UnitOfWork.cs
  IUnitOfWork.cs

Services/
  Interfaces/
    IPatientService.cs
  Implementations/
    PatientService.cs

Controllers/
  PatientsController.cs
```

### 15.2 Repository responsibilities

Repositories should contain only persistence operations. Do not place authorization, workflow, notification, or cross-module rules inside repositories.

- **EF Core repository:** Create, update, soft-delete, and tracked entity queries.
- **Dapper read repository:** High-volume searches, reports, dashboards, joins, and SQL Server functions.
- **Custom repository:** Domain-specific methods such as patient duplicate detection or specimen queue queries.

Avoid an unrestricted generic repository in public application code. A generic repository may contain basic operations, while each feature owns meaningful repository methods.

### 15.3 Unit of Work

The Unit of Work owns EF Core's change-tracking and transaction boundary.

```csharp
public interface IUnitOfWork : IAsyncDisposable
{
    IPatientRepository Patients { get; }
    ITestCatalogRepository TestCatalog { get; }

    Task BeginTransactionAsync(CancellationToken cancellationToken = default);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task CommitAsync(CancellationToken cancellationToken = default);
    Task RollbackAsync(CancellationToken cancellationToken = default);
}
```

Recommended rule: one HTTP command creates or updates the Unit of Work, calls domain services, saves once, commits once, and returns a DTO. One service method should not commit independently.

For read-only operations, skip both the Unit of Work and Dapper transactions unless a specific transaction is required.

### 15.4 Dapper configuration

Install:

```text
Microsoft.Data.SqlClient
Dapper
```

Register SQL connections through dependency injection:

```csharp
builder.Services.AddScoped<SqlConnection>(_ =>
    new SqlConnection(builder.Configuration.GetConnectionString("HealthLab")));

builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IPatientReadRepository, PatientReadRepository>();
```

Example Dapper read repository:

```csharp
public sealed class PatientReadRepository : IPatientReadRepository
{
    private readonly SqlConnection _connection;

    public PatientReadRepository(SqlConnection connection)
        => _connection = connection;

    public async Task<IReadOnlyList<PatientDto>> SearchAsync(
        PatientSearchRequest request,
        CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT PatientId, MedicalRecordNumber, FirstName, LastName,
                   DateOfBirth, Gender, Phone, IsActive
            FROM Patients
            WHERE (@Search IS NULL OR
                   MedicalRecordNumber LIKE @SearchPattern OR
                   FirstName LIKE @SearchPattern OR
                   LastName LIKE @SearchPattern)
              AND (@BranchId IS NULL OR BranchId = @BranchId)
            ORDER BY LastName, FirstName
            OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
            """;

        var parameters = new
        {
            request.Search,
            SearchPattern = $"%{request.Search}%",
            request.BranchId,
            request.Offset,
            request.PageSize
        };

        var rows = await _connection.QueryAsync<PatientDto>(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        return rows.AsList();
    }
}
```

Always use parameter objects or `DynamicParameters`. Never concatenate search values or identifiers into SQL.

### 15.5 EF Core repository and Unit of Work

EF Core should be used for migrations, change tracking, validation, relationships, and transactional writes.

```csharp
public interface IRepository<T> where T : class
{
    Task<T?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    IQueryable<T> Query();
    void Add(T entity);
    void Update(T entity);
    void Remove(T entity);
}

public sealed class Repository<T> : IRepository<T> where T : class
{
    private readonly HealthLabDbContext _context;

    public Repository(HealthLabDbContext context)
        => _context = context;

    public Task<T?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
        => _context.Set<T>().FindAsync(new object[] { id }, cancellationToken).AsTask();

    public IQueryable<T> Query() => _context.Set<T>();

    public void Add(T entity) => _context.Set<T>().Add(entity);

    public void Update(T entity) => _context.Set<T>().Update(entity);

    public void Remove(T entity) => _context.Set<T>().Remove(entity);
}
```

Do not expose `IQueryable` from services or controllers. It is acceptable inside repository implementations and custom repository methods, but application/API code should receive DTOs or domain results.

### 15.6 Service responsibilities

A service implements use cases and business rules:

- Validate the request.
- Confirm branch and object permissions.
- Load entities.
- Execute domain rules.
- Map and return DTOs.
- Raise domain events or notifications.
- Coordinate the Unit of Work transaction.

Example:

```csharp
public sealed class PatientService : IPatientService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public PatientService(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<PatientDto> CreateAsync(
        CreatePatientRequest request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.BeginTransactionAsync(cancellationToken);

        try
        {
            var patient = _mapper.Map<Patient>(request);

            // Execute duplicate detection and domain validation here.
            _unitOfWork.Patients.Add(patient);

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await _unitOfWork.CommitAsync(cancellationToken);

            return _mapper.Map<PatientDto>(patient);
        }
        catch
        {
            await _unitOfWork.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
```

### 15.7 AutoMapper

Install:

```text
AutoMapper
```

Configure a profile:

```csharp
public sealed class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<Patient, PatientDto>();
        CreateMap<CreatePatientRequest, Patient>()
            .ForMember(destination => destination.Id, options => options.Ignore())
            .ForMember(destination => destination.MedicalRecordNumber,
                options => options.Ignore());
    }
}
```

Register it:

```csharp
builder.Services.AddAutoMapper(typeof(MappingProfile).Assembly);
```

Use explicit mappings for security-sensitive fields. Never automatically expose password hashes, internal identifiers, audit values, or clinical data that is not allowed for the current role.

### 15.8 Dependency Injection registration

```csharp
builder.Services.AddDbContext<HealthLabDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("HealthLab")));

builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IPatientService, PatientService>();
builder.Services.AddScoped<IPatientReadRepository, PatientReadRepository>();
```

### 15.9 EF Core versus Dapper decision table

| Operation                           | Recommended technology                                   |
| ----------------------------------- | -------------------------------------------------------- |
| Aggregate create/update             | EF Core + Unit of Work                                   |
| Transactional domain workflow       | EF Core                                                  |
| Patient and order search            | Dapper                                                   |
| Reports and dashboards              | Dapper                                                   |
| Complex joins                       | Dapper                                                   |
| EF migrations and schema management | EF Core                                                  |
| Bulk imports                        | SQL bulk operations or a separate bulk-import repository |

### 15.10 Recommended transaction rules

- Keep transactions short.
- Use one Unit of Work per HTTP request.
- Do not perform external AI, email, SMS, or file operations inside a database transaction.
- Commit database changes before publishing notifications or queued jobs.
- Use optimistic concurrency for released reports and invoice updates.
- Use Dapper for read models and EF Core for transactional domain writes.
- Test that every service rollback path and exception path works correctly.

## 16. Stored Procedures

Stored procedures can be used for controlled write operations, reporting, bulk processing, and frequently optimized SQL Server workloads. Prefer EF Core and normal LINQ for everyday entity workflows, and use stored procedures when execution plans, locking, reporting, or operational requirements justify them.

### 16.1 Recommended procedure types

| Use case                           | Recommended pattern                                       |
| ---------------------------------- | --------------------------------------------------------- |
| Patient duplicate search           | Stored procedure with bounded search and paginated result |
| Order registration                 | Stored procedure or EF Core transaction                   |
| Specimen receive/reject            | Stored procedure with status validation                   |
| Result verification                | EF Core transaction with explicit domain rules            |
| Report listing and patient history | Dapper read model + stored procedure                      |
| Dashboard aggregates               | Stored procedure or optimized SQL views                   |
| Inventory movement                 | EF Core transaction or stored procedure                   |
| Bulk analyzer import               | Dedicated import procedure or staged tables               |
| Audit and operational reports      | Stored procedure with read-only parameters                |

### 16.2 Naming convention

Use namespaced names grouped by module:

```text
usp_Patient_Search
usp_Patient_GetById
usp_LabOrder_Register
usp_LabOrder_GetWorkQueue
usp_Specimen_Receive
usp_Specimen_Reject
usp_TestResult_Verify
usp_Report_GetPatientHistory
usp_Billing_CreateInvoice
usp_Inventory_PostTransaction
usp_AI_LogRequest
```

Recommended rules:

- Prefix procedures with `usp_`.
- Use PascalCase and include the module name.
- Use verbs such as `Create`, `Update`, `Search`, `Get`, `Register`, `Receive`, or `Verify`.
- Prefix reporting-only procedures with `rpt_` if a separate namespace is preferred.
- Never use dynamic SQL unless the query is impossible to parameterize safely.
- Keep procedure names and parameter names aligned with application contracts.

### 16.3 Parameter rules

- Use SQL Server types that match entity and EF Core types.
- Use `bigint` for identifiers unless the project explicitly uses UUIDs.
- Use `nvarchar` for Unicode text and `nvarchar(max)` only when content requires it.
- Use `decimal(18,2)` for money.
- Use UTC `datetime2(3)` or `datetime2(7)` for timestamps.
- Define `@BranchId` and scope every branch-sensitive procedure.
- Pass `@ActorUserId`, `@CorrelationId`, and `@ClientIpAddress` for auditable actions.
- Add `@RowCount` or `@ReturnCode` when the caller needs a clear status.
- Bound paginated searches with `@PageNumber` and `@PageSize`.

### 16.4 Patient search procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_Patient_Search
    @BranchId bigint,
    @Search nvarchar(100) = NULL,
    @PageNumber int = 1,
    @PageSize int = 20
AS
BEGIN
    SET NOCOUNT ON;

    IF @BranchId IS NULL
        THROW 50001, 'BranchId is required.', 1;

    IF @PageNumber < 1
        THROW 50002, 'PageNumber must be greater than zero.', 1;

    IF @PageSize < 1 OR @PageSize > 100
        THROW 50003, 'PageSize must be between 1 and 100.', 1;

    DECLARE @SearchPattern nvarchar(102) =
        CASE WHEN NULLIF(LTRIM(RTRIM(@Search)), '') IS NULL
             THEN NULL
             ELSE '%' + LTRIM(RTRIM(@Search)) + '%' END;

    SELECT
        p.PatientId,
        p.MedicalRecordNumber,
        p.FirstName,
        p.LastName,
        p.DateOfBirth,
        p.Gender,
        p.Phone,
        p.IsActive
    FROM dbo.Patients AS p
    WHERE p.BranchId = @BranchId
      AND p.IsDeleted = 0
      AND (
            @SearchPattern IS NULL
            OR p.MedicalRecordNumber LIKE @SearchPattern
            OR p.FirstName LIKE @SearchPattern
            OR p.LastName LIKE @SearchPattern
            OR p.Phone LIKE @SearchPattern
          )
    ORDER BY p.LastName, p.FirstName, p.PatientId
    OFFSET (@PageNumber - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;

    SELECT COUNT_BIG(*) AS TotalCount
    FROM dbo.Patients AS p
    WHERE p.BranchId = @BranchId
      AND p.IsDeleted = 0
      AND (
            @SearchPattern IS NULL
            OR p.MedicalRecordNumber LIKE @SearchPattern
            OR p.FirstName LIKE @SearchPattern
            OR p.LastName LIKE @SearchPattern
            OR p.Phone LIKE @SearchPattern
          );
END;
GO
```

### 16.5 Specimen receive procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_Specimen_Receive
    @SpecimenId bigint,
    @BranchId bigint,
    @ActorUserId bigint,
    @ReceivedAtUtc datetime2(7),
    @CorrelationId uniqueidentifier,
    @Success bit OUTPUT,
    @ErrorMessage nvarchar(500) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @Success = 0;
    SET @ErrorMessage = NULL;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS
        (
            SELECT 1
            FROM dbo.Specimens
            WHERE SpecimenId = @SpecimenId
              AND BranchId = @BranchId
              AND IsDeleted = 0
        )
        BEGIN
            SET @ErrorMessage = 'Specimen was not found in the current branch.';
            ROLLBACK TRANSACTION;
            RETURN;
        END;

        UPDATE dbo.Specimens
        SET Status = 'Received',
            ReceivedAtUtc = @ReceivedAtUtc,
            UpdatedAtUtc = SYSUTCDATETIME(),
            UpdatedBy = @ActorUserId
        WHERE SpecimenId = @SpecimenId
          AND BranchId = @BranchId
          AND Status = 'Collected'
          AND IsDeleted = 0;

        IF @@ROWCOUNT <> 1
        BEGIN
            SET @ErrorMessage = 'Specimen is no longer in the collectable status.';
            ROLLBACK TRANSACTION;
            RETURN;
        END;

        INSERT INTO dbo.SpecimenEvents
        (
            SpecimenId,
            BranchId,
            EventType,
            EventAtUtc,
            PerformedBy,
            CorrelationId
        )
        VALUES
        (
            @SpecimenId,
            @BranchId,
            'Received',
            @ReceivedAtUtc,
            @ActorUserId,
            @CorrelationId
        );

        COMMIT TRANSACTION;
        SET @Success = 1;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;
END;
GO
```

Adapt this example to the actual schema names and concurrency strategy.

### 16.6 Dapper stored procedure execution

Execute a procedure with `CommandType.StoredProcedure`.

```csharp
public async Task<IReadOnlyList<PatientDto>> SearchAsync(
    PatientSearchRequest request,
    CancellationToken cancellationToken = default)
{
    var parameters = new
    {
        request.BranchId,
        request.Search,
        request.PageNumber,
        request.PageSize
    };

    using var multi = await _connection.QueryMultipleAsync(
        new CommandDefinition(
            "dbo.usp_Patient_Search",
            parameters,
            commandType: CommandType.StoredProcedure,
            cancellationToken: cancellationToken));

    var rows = (await multi.ReadAsync<PatientDto>()).AsList();
    var count = await multi.ReadFirstAsync<PatientCountDto>();

    return rows;
}
```

Call output parameters with Dapper:

```csharp
var parameters = new DynamicParameters();
parameters.Add("@SpecimenId", specimenId, DbType.Int64);
parameters.Add("@BranchId", branchId, DbType.Int64);
parameters.Add("@ActorUserId", actorUserId, DbType.Int64);
parameters.Add("@ReceivedAtUtc", receivedAtUtc, DbType.DateTime2);
parameters.Add("@CorrelationId", correlationId, DbType.Guid);
parameters.Add("@Success", dbType: DbType.Boolean,
    direction: ParameterDirection.Output);
parameters.Add("@ErrorMessage", dbType: DbType.String,
    size: 500, direction: ParameterDirection.Output);

await _connection.ExecuteAsync(
    "dbo.usp_Specimen_Receive",
    parameters,
    commandType: CommandType.StoredProcedure);

var success = parameters.Get<bool>("@Success");
var errorMessage = parameters.Get<string>("@ErrorMessage");
```

### 16.7 Transaction and consistency rules

- Let the database procedure manage its own transaction for a procedure-owned workflow.
- Do not open an EF Core transaction and a second SQL transaction around the same procedure unless there is a specific distributed-workflow requirement.
- Use `SET NOCOUNT ON` to avoid extra result counts.
- Use `SET XACT_ABORT ON` for controlled write procedures.
- Validate branch, user, status, and row version inside the procedure.
- Insert audit events in the same transaction as the protected action.
- Keep external HTTP calls outside stored-procedure transactions.
- Never write clinical records only because a procedure returned success; verify the affected row and resulting state.
- Return domain errors as output parameters or result contracts rather than exposing SQL exception text to callers.

### 16.8 Stored procedure audit pattern

```sql
INSERT INTO dbo.AuditLogs
(
    BranchId,
    ActorUserId,
    Action,
    EntityType,
    EntityId,
    OldValueJson,
    NewValueJson,
    CorrelationId,
    PerformedAtUtc
)
VALUES
(
    @BranchId,
    @ActorUserId,
    'SpecimenReceived',
    'Specimen',
    @SpecimenId,
    '{"Status":"Collected"}',
    '{"Status":"Received"}',
    @CorrelationId,
    SYSUTCDATETIME()
);
```

### 16.9 Security and deployment

- Grant execute permissions only; do not grant broad table access to the application role.
- Use least-privilege SQL credentials for the API.
- Review procedures for SQL injection and only use parameterized dynamic SQL.
- Include procedures in database migrations or versioned migration scripts.
- Add a release script to create or alter procedures in a known order.
- Capture execution plans and performance baselines before and after deployment.
- Never store AI prompts or secrets in procedure text or temporary tables.
- Document procedure parameters and expected result sets for each release.

### 16.10 Testing stored procedures

- Test valid and invalid branch scopes.
- Test missing rows and duplicate execution.
- Test procedures called twice with the same request.
- Test status transitions and invalid state changes.
- Verify rollback on constraint and exception failures.
- Validate output parameters and all result sets.
- Test concurrent users changing the same specimen, order, or report.
- Verify audit rows are committed in the same transaction.
- Benchmark paginated searches and dashboard procedures with realistic data volumes.
