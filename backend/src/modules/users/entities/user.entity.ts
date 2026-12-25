// src/entity/User.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from "typeorm";

@Entity("users") 
export class User {
  @PrimaryGeneratedColumn("uuid") 
  id: string;

  @Column({ type: "varchar", length: 100 })
  firstName: string;

  @Column({ type: "varchar", length: 100, unique: true })
  email: string;

  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @CreateDateColumn() // Automatically sets timestamp on insert
  createdAt: Date;
}
