# Library Management System

A Library Management System data-layer project built with NestJS, TypeScript, Prisma ORM, and PostgreSQL.

The project models users, books, genres, and book reviews using a relational database.

## Technology Stack

- Backend: NestJS
- Programming Language: TypeScript
- ORM: Prisma 6
- Database: PostgreSQL
- Database Hosting: Neon

## Project Structure

- api/prisma/schema.prisma: Database models and relationships.
- api/prisma/seed.ts: Database seed script.
- api/prisma/migrations/: Database migration history.
- api/src/prisma/prisma.service.ts: Prisma database connection service.
- api/src/prisma/prisma.module.ts: NestJS module providing PrismaService.
- api/.env.example: Example database configuration.
- README.md: Project documentation.

## Database Schema

The database contains four main models:

- User: Stores user information, including name, email, password, and role.
- Genre: Stores book genres and descriptions.
- Book: Stores book information and references its genre.
- Review: Stores user ratings and comments about books.

### Role Enum

The Role enum defines two user roles:

- PATRON: The default role for a registered user.
- LIBRARIAN: A user with librarian responsibilities.

### Database Relationships

- One genre can have many books.
- Each book belongs to one genre.
- One user can write multiple reviews.
- One book can receive multiple reviews.
- Each review belongs to one user and one book.

## Schema Decisions

### Why does Book reference Genre instead of embedding it?

The Book model uses a `genreId` foreign key to reference the Genre model rather than storing the genre name directly in every book record.

This design follows relational database normalisation principles.

1. Reduces data duplication: A genre such as Fiction is stored once in the Genre table instead of being repeated across multiple book records.
2. Improves data consistency: If a genre description changes, it can be updated in one place without updating every associated book.
3. Supports relationships: One genre can be associated with many books through a one-to-many relationship.
4. Enforces referential integrity: The foreign key ensures that a book references an existing genre.
5. Improves maintainability: Genres can be managed independently from books.

The relationship is implemented using:

`genreId String`

`genre Genre @relation(fields: [genreId], references: [id], onDelete: Restrict)`

The `genreId` field stores the referenced genre's ID, while the relation connects the Book and Genre models.

### Prisma and Document Databases

Prisma is an ORM used to work with databases, including relational databases such as PostgreSQL. It maps application models to database tables and supports relationships through foreign keys.

A document database, such as MongoDB, stores data in flexible document structures, often using nested objects and arrays. Related information can be embedded inside a document or linked through references.

A key difference is that relational databases organise data into tables with defined relationships, while document databases organise data into documents that can contain nested information.

## Getting Started

### Prerequisites

- Node.js and npm
- A PostgreSQL database
- A database connection URL

### 1. Enter the API directory

`cd api`

### 2. Install dependencies

`npm install`

### 3. Configure environment variables

Copy the example environment file:

`cp .env.example .env`

Open `api/.env` and replace the placeholder DATABASE_URL with your own PostgreSQL connection URL.

Do not commit your actual `.env` file or share its credentials.

### 4. Apply database migrations

`npx prisma migrate dev`

This creates or updates database tables based on the Prisma schema.

### 5. Seed the database

`npx prisma db seed`

The seed script creates or confirms four genres and inserts 15 books distributed across those genres. It checks for existing books to avoid duplicate entries when rerun.

### 6. Build the application

`npm run build`

A successful build confirms that the TypeScript application compiles.

## Prisma Service

The application uses a dedicated PrismaService that extends PrismaClient and implements NestJS's OnModuleInit lifecycle interface.

The service connects to the database when the NestJS module is initialised:

`await this.$connect();`

The PrismaModule provides and exports the service so it can be used by other application modules.
