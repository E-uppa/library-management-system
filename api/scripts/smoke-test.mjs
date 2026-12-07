const baseUrl = process.env.API_BASE_URL ?? 'http://localhost:3000';

const librarianEmail = process.env.LIBRARIAN_EMAIL;
const librarianPassword = process.env.LIBRARIAN_PASSWORD;

if (!librarianEmail || !librarianPassword) {
  throw new Error(
    'LIBRARIAN_EMAIL or LIBRARIAN_PASSWORD is missing from .env.',
  );
}

async function api(label, path, options = {}, expectedStatus = 200) {
  const headers = {};

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  const text = await response.text();

  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (response.status !== expectedStatus) {
    throw new Error(
      `${label} failed. Expected ${expectedStatus}, received ${response.status}. Response: ${text}`,
    );
  }

  console.log(`PASS: ${label} (${response.status})`);

  return data;
}

async function main() {
  console.log('\nLIBRARY MANAGEMENT SYSTEM - API TESTS\n');

  const tag = Date.now();
  const patronEmail = `test-patron-${tag}@example.com`;

  // 1. Register a patron.
  const registration = await api(
    'Register patron',
    '/auth/register',
    {
      method: 'POST',
      body: {
        name: 'Automated Test Patron',
        email: patronEmail,
        password: 'PatronPass123!',
      },
    },
    201,
  );

  if (registration.user?.role !== 'PATRON') {
    throw new Error('New registrations must receive the PATRON role.');
  }

  // 2. Log in as patron.
  const patronLogin = await api(
    'Login patron',
    '/auth/login',
    {
      method: 'POST',
      body: {
        email: patronEmail,
        password: 'PatronPass123!',
      },
    },
    200,
  );

  const patronToken = patronLogin.accessToken;

  if (!patronToken) {
    throw new Error('Patron login did not return an access token.');
  }

  // 3. Log in as seeded librarian.
  const librarianLogin = await api(
    'Login librarian',
    '/auth/login',
    {
      method: 'POST',
      body: {
        email: librarianEmail,
        password: librarianPassword,
      },
    },
    200,
  );

  const librarianToken = librarianLogin.accessToken;

  if (!librarianToken || librarianLogin.user?.role !== 'LIBRARIAN') {
    throw new Error('Seeded librarian login or role check failed.');
  }

  // 4. Validate genre creation.
  const invalidGenre = await api(
    'Reject invalid genre data',
    '/genres',
    {
      method: 'POST',
      body: { name: '' },
    },
    400,
  );

  // 5. Create a genre.
  const genreName = `API Test Genre ${tag}`;

  const genre = await api(
    'Create genre',
    '/genres',
    {
      method: 'POST',
      body: {
        name: genreName,
        description: 'Created by the automated API test.',
      },
    },
    201,
  );

  const genreId = genre.id;

  if (!genreId) {
    throw new Error('Genre creation did not return an ID.');
  }

  // 6. Retrieve genres.
  const genres = await api('Get all genres', '/genres');

  if (!Array.isArray(genres)) {
    throw new Error('The genres endpoint did not return an array.');
  }

  await api('Get genre by ID', `/genres/${genreId}`);

  // 7. Update genre.
  await api(
    'Update genre',
    `/genres/${genreId}`,
    {
      method: 'PATCH',
      body: {
        description: 'Updated by the automated API test.',
      },
    },
  );

  // 8. Create a book as librarian.
  const bookTitle = `API Test Book ${tag}`;

  const book = await api(
    'Create book as librarian',
    '/books',
    {
      method: 'POST',
      token: librarianToken,
      body: {
        title: bookTitle,
        author: `API Test Author ${tag}`,
        publishedYear: 2024,
        totalCopies: 3,
        availableCopies: 3,
        genreId,
      },
    },
    201,
  );

  const bookId = book.id;

  if (!bookId) {
    throw new Error('Book creation did not return an ID.');
  }

  // 9. Test public book listing and pagination.
  const listing = await api(
    'List books with pagination',
    '/books?page=1&limit=10',
  );

  if (
    !Array.isArray(listing.data) ||
    !listing.pagination
  ) {
    throw new Error('Book pagination response is incomplete.');
  }

  // 10. Search by title and author.
  const titleSearch = await api(
    'Search books by title',
    `/books?title=${encodeURIComponent(bookTitle)}`,
  );

  if (!titleSearch.data.some((item) => item.id === bookId)) {
    throw new Error('Title search did not return the created book.');
  }

  const authorSearch = await api(
    'Search books by author',
    `/books?author=${encodeURIComponent(`API Test Author ${tag}`)}`,
  );

  if (!authorSearch.data.some((item) => item.id === bookId)) {
    throw new Error('Author search did not return the created book.');
  }

  await api(
    'Search books by title or author',
    `/books?search=${encodeURIComponent(bookTitle)}`,
  );

  // 11. Filter books by genre.
  const genreFilter = await api(
    'Filter books by genre',
    `/books?genreId=${genreId}`,
  );

  if (!genreFilter.data.some((item) => item.id === bookId)) {
    throw new Error('Genre filter did not return the created book.');
  }

  // 12. Retrieve one book.
  await api('Get book by ID', `/books/${bookId}`);

  // 13. Update the book.
  await api(
    'Update book as librarian',
    `/books/${bookId}`,
    {
      method: 'PATCH',
      token: librarianToken,
      body: {
        description: 'Updated by the automated API test.',
        totalCopies: 4,
        availableCopies: 4,
      },
    },
  );

  // 14. Verify that a patron cannot create a book.
  await api(
    'Block patron from creating a book',
    '/books',
    {
      method: 'POST',
      token: patronToken,
      body: {
        title: 'Restricted Test Book',
        author: 'Test Author',
        genreId,
      },
    },
    403,
  );

  // 15. Verify that a genre in use cannot be deleted.
  await api(
    'Block deletion of a genre with books',
    `/genres/${genreId}`,
    { method: 'DELETE' },
    409,
  );

  // 16. Delete book, then genre.
  await api(
    'Delete book as librarian',
    `/books/${bookId}`,
    {
      method: 'DELETE',
      token: librarianToken,
    },
  );

  await api(
    'Delete genre',
    `/genres/${genreId}`,
    { method: 'DELETE' },
  );

  console.log('\nALL API TESTS PASSED.\n');
}

main().catch((error) => {
  console.error('\nAPI TEST FAILED:\n');
  console.error(error.message);
  process.exitCode = 1;
});
