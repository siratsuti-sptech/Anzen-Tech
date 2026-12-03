-- -----------------------------------------------------
-- Schema anzen_glp
-- -----------------------------------------------------
CREATE SCHEMA IF NOT EXISTS `anzen_glp` ;
USE `anzen_glp` ;

-- -----------------------------------------------------
-- Table `anzen_glp`.`endereco`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `anzen_glp`.`endereco` (
  `idEndereco` INT NULL DEFAULT NULL AUTO_INCREMENT,
  `cep` CHAR(9) NULL DEFAULT NULL,
  `logradouro` VARCHAR(90) NULL DEFAULT NULL,
  `bairro` VARCHAR(90) NULL DEFAULT NULL,
  `numero` VARCHAR(10) NULL DEFAULT NULL,
  `cidade` VARCHAR(45) NULL DEFAULT NULL,
  `uf` CHAR(2) NULL DEFAULT NULL,
  `complemento` VARCHAR(45) NULL DEFAULT NULL,
  PRIMARY KEY (`idEndereco`));


-- -----------------------------------------------------
-- Table `anzen_glp`.`empresa`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `anzen_glp`.`empresa` (
  `idEmpresa` INT NULL DEFAULT NULL AUTO_INCREMENT,
  `razaoSocial` VARCHAR(90) NULL DEFAULT NULL,
  `nomeFantasia` VARCHAR(90) NULL DEFAULT NULL,
  `cnpjMatriz` CHAR(14) NULL DEFAULT NULL,
  `telefoneContato` VARCHAR(20) NULL DEFAULT NULL,
  `emailContato` VARCHAR(90) NULL DEFAULT NULL,
  PRIMARY KEY (`idEmpresa`));


-- -----------------------------------------------------
-- Table `anzen_glp`.`estabelecimento`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `anzen_glp`.`estabelecimento` (
  `fkEndereco` INT NOT NULL,
  `fkEmpresa` INT NOT NULL,
  `idEstabelecimento` INT NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(45) NULL,
  `segmento` VARCHAR(45) NULL,
  `cnpjFilial` VARCHAR(45) NULL,
  PRIMARY KEY (`idEstabelecimento`, `fkEndereco`, `fkEmpresa`),
  INDEX `fk_endereco_has_empresa_empresa1_idx` (`fkEmpresa` ASC) VISIBLE,
  INDEX `fk_endereco_has_empresa_endereco1_idx` (`fkEndereco` ASC) VISIBLE,
  CONSTRAINT `fk_endereco_has_empresa_endereco1`
    FOREIGN KEY (`fkEndereco`)
    REFERENCES `anzen_glp`.`endereco` (`idEndereco`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION,
  CONSTRAINT `fk_endereco_has_empresa_empresa1`
    FOREIGN KEY (`fkEmpresa`)
    REFERENCES `anzen_glp`.`empresa` (`idEmpresa`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION);


-- -----------------------------------------------------
-- Table `anzen_glp`.`sensor`
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `anzen_glp`.`sensor` (
  `idSensor` INT NULL DEFAULT NULL AUTO_INCREMENT,
  `modeloSensor` VARCHAR(30) NULL DEFAULT NULL,
  `localSensor` VARCHAR(80) NULL DEFAULT NULL,
  `dataInstalacao` DATE NULL DEFAULT NULL,
  `statusSensor` TINYINT NULL DEFAULT NULL,
  `ultimaManutencao` DATE NULL DEFAULT NULL,
  `fkEstabelecimento` INT NOT NULL,
  PRIMARY KEY (`idSensor`),
  INDEX `fk_sensor_estabelecimento1_idx` (`fkEstabelecimento` ASC) VISIBLE,
  CONSTRAINT `fk_sensor_estabelecimento1`
    FOREIGN KEY (`fkEstabelecimento`)
    REFERENCES `anzen_glp`.`estabelecimento` (`idEstabelecimento`)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION);