import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Product, ProductImage } from './entities';
import { Repository } from 'typeorm';
import { PaginationDto } from '../common/dto/pagination.dto';
import { validate as isUUID } from 'uuid';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger('ProductsService');
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,
  ) {}

  async create(createProductDto: CreateProductDto) {
    try {
      const { images = [], ...productsDetails } = createProductDto;
      const product = this.productRepository.create({
        ...productsDetails,
        images: images.map((img) =>
          this.productImageRepository.create({ url: img }),
        ),
      });
      console.log('pedo');
      await this.productRepository.save(product);

      return { ...product, images };
    } catch (error) {
      this.handleDBExeption(error);
    }
  }

  async findAll(paginatioDto: PaginationDto) {
    const { limit, offset = 0 } = paginatioDto;
    const productcs = await this.productRepository.find({
      take: limit,
      skip: offset,
    });

    return productcs;
  }

  async findOne(term: string) {
    let product: Product | null = null;
    if (isUUID(term)) {
      product = await this.productRepository.findOneBy({ id: term });
    } else {
      const queryBuilder = this.productRepository.createQueryBuilder();
      product = await queryBuilder
        .where('UPPER(title)=:title or LOWER(slug)=:slug', {
          title: term.toUpperCase(),
          slug: term.toLocaleLowerCase(),
        })
        .getOne();
    }
    if (!product) {
      throw new NotFoundException(`Producto no encontrado, id: ${term}`);
    }
    return product;
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const product = await this.productRepository.preload({
      id: id,
      ...updateProductDto,
      images: [],
    });
    if (!product)
      throw new BadRequestException(`Producto no encontrado con el id: ${id}`);
    try {
      await this.productRepository.save(product);
      return product;
    } catch (error) {
      this.handleDBExeption(error);
    }
  }
  async remove(id: string) {
    const product = await this.findOne(id);
    await this.productRepository.remove(product);
  }

  private handleDBExeption(error: any) {
    if ((error as { code: string }).code === '23505') {
      throw new BadRequestException(
        `Dato ya registrado: ${(error as { detail: string }).detail}`,
      );
    }
    this.logger.error((error as Error).message);
    throw new InternalServerErrorException('Revisar los Logs');
  }
}
