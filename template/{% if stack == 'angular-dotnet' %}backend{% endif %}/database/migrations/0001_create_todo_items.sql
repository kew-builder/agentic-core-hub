-- Schema changes are numbered SQL scripts, run once each by DbUp (journal: dbup.SchemaVersions).
-- Never edit a script that has run anywhere: add the next number instead.
-- After adding a script: `node scripts/db-scaffold.mjs` regenerates the entities and AppDbContext.

CREATE TABLE dbo.TodoItems
(
    Id          uniqueidentifier NOT NULL CONSTRAINT PK_TodoItems PRIMARY KEY,
    OwnerId     nvarchar(128)    NOT NULL,
    Title       nvarchar(200)    NOT NULL,
    IsDone      bit              NOT NULL,
    CompletedAt datetime2        NULL,
    CreatedAt   datetime2        NOT NULL,
    UpdatedAt   datetime2        NOT NULL,
    RowVersion  rowversion       NOT NULL
);

-- Every query filters by owner; list pages are ordered by creation time.
CREATE INDEX IX_TodoItems_OwnerId_CreatedAt ON dbo.TodoItems (OwnerId, CreatedAt);
