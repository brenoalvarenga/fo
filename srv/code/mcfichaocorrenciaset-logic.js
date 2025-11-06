/**
 * 
 * @On(event = { "READ" }, entity = "foService.MCFichaOcorrenciaSet")
 * @param {cds.Request} request - User information, tenant-specific CDS model, headers and query parameters
 * @param {Function} next - Callback function to the next handler
*/
module.exports = async function(request, next) {
	const cds = require('@sap/cds');
	
	// Connect to the external service
	const ZGWFO_SRV = await cds.connect.to('ZGWFO_SRV');
	
	// Delegate the request to the external service
	return ZGWFO_SRV.run(request.query);
}