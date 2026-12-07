import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';

@Injectable()
export class GenresService {
  constructor(private readonly prisma: PrismaService) {}

  // Create a new genre.
  async create(dto: CreateGenreDto) {
    try {
      return await this.prisma.genre.create({
        data: {
          name: dto.name,
          description: dto.description,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A genre with this name already exists.',
        );
      }
      throw error;
    }
  }

  // Retrieve all genres.
  async findAll() {
    return this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // Retrieve one genre.
  async findOne(id: string) {
    const genre = await this.prisma.genre.findUnique({
      where: { id },
    });

    if (!genre) {
      throw new NotFoundException('Genre not found.');
    }

    return genre;
  }

  // Update a genre.
  async update(id: string, dto: UpdateGenreDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Provide at least one field to update.',
      );
    }

    await this.findOne(id);

    const data: Prisma.GenreUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name;
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    try {
      return await this.prisma.genre.update({
        where: { id },
        data,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A genre with this name already exists.',
        );
      }
      throw error;
    }
  }

  // Delete a genre.
  async remove(id: string) {
    // Confirm that the genre exists.
    await this.findOne(id);

    // Check whether books are associated with it.
    const associatedBooks = await this.prisma.book.count({
      where: { genreId: id },
    });

    // Prevent deletion when books are still associated.
    if (associatedBooks > 0) {
      throw new ConflictException(
        `Cannot delete this genre because ${associatedBooks} book(s) are associated with it.`,
      );
    }

    try {
      const deletedGenre = await this.prisma.genre.delete({
        where: { id },
      });

      return {
        message: 'Genre deleted successfully.',
        genre: deletedGenre,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Cannot delete this genre because books are associated with it.',
        );
      }
      throw error;
    }
  }
}