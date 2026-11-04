import "reflect-metadata";
import "./env";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true }); // rawBody: Stripe signatures
  app.enableShutdownHooks(); // on SIGTERM, sends in progress finish before the database closes
  app.enableCors({ origin: process.env.WEB_URL ?? "http://localhost:3000", credentials: true });
  const config = new DocumentBuilder().setTitle("Harmony API").setVersion("1.0").build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, config));
  await app.listen(process.env.PORT ?? 4000);
}

bootstrap();
