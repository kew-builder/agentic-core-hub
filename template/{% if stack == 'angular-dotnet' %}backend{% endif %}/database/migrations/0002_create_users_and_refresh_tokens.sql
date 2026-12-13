-- Sign-in owned by this API (ADR 0005): users with hashed passwords, and refresh tokens
-- stored as SHA-256 hashes (the raw token only ever lives in the browser's HttpOnly cookie).

CREATE TABLE dbo.Users
(
    Id               uniqueidentifier NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    UserName         nvarchar(100)    NOT NULL,
    PasswordHash     nvarchar(500)    NOT NULL,
    Role             nvarchar(50)     NOT NULL,
    FailedLoginCount int              NOT NULL,
    LockoutEndsAt    datetime2        NULL,
    CreatedAt        datetime2        NOT NULL,
    UpdatedAt        datetime2        NOT NULL,
    RowVersion       rowversion       NOT NULL
);

CREATE UNIQUE INDEX UX_Users_UserName ON dbo.Users (UserName);

CREATE TABLE dbo.RefreshTokens
(
    Id         uniqueidentifier NOT NULL CONSTRAINT PK_RefreshTokens PRIMARY KEY,
    UserId     uniqueidentifier NOT NULL CONSTRAINT FK_RefreshTokens_Users REFERENCES dbo.Users (Id) ON DELETE CASCADE,
    TokenHash  char(64)         NOT NULL,
    ExpiresAt  datetime2        NOT NULL,
    RevokedAt  datetime2        NULL,
    CreatedAt  datetime2        NOT NULL,
    UpdatedAt  datetime2        NOT NULL,
    RowVersion rowversion       NOT NULL
);

CREATE UNIQUE INDEX UX_RefreshTokens_TokenHash ON dbo.RefreshTokens (TokenHash);
CREATE INDEX IX_RefreshTokens_UserId ON dbo.RefreshTokens (UserId);
