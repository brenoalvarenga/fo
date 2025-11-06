using { ZGWFO_SRV } from './external/ZGWFO_SRV.cds'; 
using { ZGWFO_SRV as external } from './external/ZGWFO_SRV';

@path : '/service/foService'
service foService {

    @readonly
    entity MCTipoFOSet as projection on external.MCTipoFOSet;
    
    @readonly
    entity MCTipoDocumentoSet as projection on external.MCTipoDocumentoSet;
    
    @readonly
    entity MCFichaOcorrenciaSet as projection on external.MCFichaOcorrenciaSet;

    entity HeaderDeepSet as projection on external.HeaderDeepSet;

    entity AnexosSet as projection on external.AnexosSet;
}

annotate foService with @requires : [
    'authenticated-user'
];