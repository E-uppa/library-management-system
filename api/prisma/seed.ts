import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  try {
    // Create the four genres.
    const genreData = [
      {
        name: 'Fiction',
        description: 'Imaginative stories and literary works.',
      },
      {
        name: 'Science',
        description: 'Books about scientific discoveries and concepts.',
      },
      {
        name: 'History',
        description: 'Books about historical events and people.',
      },
      {
        name: 'Technology',
        description: 'Books about computing, programming, and technology.',
      },
    ];

    const genres = await Promise.all(
      genreData.map((genre) =>
        prisma.genre.upsert({
          where: { name: genre.name },
          update: { description: genre.description },
          create: genre,
        }),
      ),
    );

    // Store each genre name alongside its database ID.
    const genreIds = new Map(
      genres.map((genre) => [genre.name, genre.id]),
    );

    // Prepare 15 sample books across the four genres.
    const books = [
      {
        title: 'Pride and Prejudice',
        author: 'Jane Austen',
        genre: 'Fiction',
        publishedYear: 1813,
        description: 'A classic novel about relationships and society.',
      },
      {
        title: 'The Great Gatsby',
        author: 'F. Scott Fitzgerald',
        genre: 'Fiction',
        publishedYear: 1925,
        description: 'A novel exploring wealth and the American Dream.',
      },
      {
        title: 'Things Fall Apart',
        author: 'Chinua Achebe',
        genre: 'Fiction',
        publishedYear: 1958,
        description: 'A novel exploring Igbo society and colonialism.',
      },
      {
        title: 'The Hobbit',
        author: 'J. R. R. Tolkien',
        genre: 'Fiction',
        publishedYear: 1937,
        description: 'A fantasy adventure about a journey and its challenges.',
      },
      {
        title: 'Cosmos',
        author: 'Carl Sagan',
        genre: 'Science',
        publishedYear: 1980,
        description: 'An exploration of the universe and scientific discovery.',
      },
      {
        title: 'A Brief History of Time',
        author: 'Stephen Hawking',
        genre: 'Science',
        publishedYear: 1988,
        description: 'An introduction to the universe, time, and cosmology.',
      },
      {
        title: 'Silent Spring',
        author: 'Rachel Carson',
        genre: 'Science',
        publishedYear: 1962,
        description: 'A study of environmental pollution and its effects.',
      },
      {
        title: 'The Selfish Gene',
        author: 'Richard Dawkins',
        genre: 'Science',
        publishedYear: 1976,
        description: 'A book explaining evolution through gene-centred theory.',
      },
      {
        title: 'Long Walk to Freedom',
        author: 'Nelson Mandela',
        genre: 'History',
        publishedYear: 1994,
        description: 'The autobiography of Nelson Mandela.',
      },
      {
        title: 'The Diary of a Young Girl',
        author: 'Anne Frank',
        genre: 'History',
        publishedYear: 1947,
        description: 'A diary documenting life during the Second World War.',
      },
      {
        title: 'Sapiens',
        author: 'Yuval Noah Harari',
        genre: 'History',
        publishedYear: 2011,
        description: 'An account of the history and development of humankind.',
      },
      {
        title: "A People's History of the United States",
        author: 'Howard Zinn',
        genre: 'History',
        publishedYear: 1980,
        description: 'A historical account from the perspectives of ordinary people.',
      },
      {
        title: 'Clean Code',
        author: 'Robert C. Martin',
        genre: 'Technology',
        publishedYear: 2008,
        description: 'Principles and practices for writing maintainable software.',
      },
      {
        title: 'The Pragmatic Programmer',
        author: 'Andrew Hunt and David Thomas',
        genre: 'Technology',
        publishedYear: 1999,
        description: 'Practical guidance for software development.',
      },
      {
        title: 'Code Complete',
        author: 'Steve McConnell',
        genre: 'Technology',
        publishedYear: 1993,
        description: 'A practical guide to software construction.',
      },
    ];

    let insertedCount = 0;
    let skippedCount = 0;

    // Insert books without creating duplicates when the script is rerun.
    for (const book of books) {
      const existingBook = await prisma.book.findFirst({
        where: {
          title: book.title,
          author: book.author,
        },
      });

      if (existingBook) {
        skippedCount++;
        continue;
      }

      const genreId = genreIds.get(book.genre);

      if (!genreId) {
        throw new Error(`Genre not found: ${book.genre}`);
      }

      await prisma.book.create({
        data: {
          title: book.title,
          author: book.author,
          publishedYear: book.publishedYear,
          description: book.description,
          totalCopies: 3,
          availableCopies: 3,
          genreId,
        },
      });

      insertedCount++;
    }

  // Create or update the librarian account
  const librarianName = process.env.LIBRARIAN_NAME;
  const librarianEmail = process.env.LIBRARIAN_EMAIL?.toLowerCase();
  const librarianPassword = process.env.LIBRARIAN_PASSWORD;

  // Check that all librarian environment variables are available
  if (!librarianName || !librarianEmail || !librarianPassword) {
    throw new Error(
      'Missing librarian environment variables. Check LIBRARIAN_NAME, LIBRARIAN_EMAIL and LIBRARIAN_PASSWORD in your .env file.',
    );
  }

  // Hash the password before storing it in the database
  const hashedPassword = await bcrypt.hash(librarianPassword, 10);

  // Create the librarian if the email does not exist.
  // If the email already exists, update the account details.
  const librarian = await prisma.user.upsert({
    where: {
      email: librarianEmail,
    },
    update: {
      name: librarianName,
      password: hashedPassword,
      role: Role.LIBRARIAN,
    },
    create: {
      name: librarianName,
      email: librarianEmail,
      password: hashedPassword,
      role: Role.LIBRARIAN,
    },
  });

  console.log(`Librarian account ready: ${librarian.email}`);

    console.log('Database seeding completed.');
    console.log(`Genres created or confirmed: ${genres.length}`);
    console.log(`Books inserted: ${insertedCount}`);
    console.log(`Existing books skipped: ${skippedCount}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Database seeding failed:', error);
  process.exitCode = 1;
});
