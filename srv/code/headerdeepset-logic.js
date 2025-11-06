/**
 * 
 * @On(event = { "CREATE" }, entity = "foService.HeaderDeepSet")
 * @param {cds.Request} request - User information, tenant-specific CDS model, headers and query parameters
 * @param {Function} next - Callback function to the next handler
*/
module.exports = async function(request, next) {
    const { HeaderDeepSet } = cds.entities('foService');
    
    try {
        // Get the data from the request
        const data = request.data;
        
        console.log('Received FO creation request:', JSON.stringify(data, null, 2));
        
        // Set user information if not provided
        if (!data.Ernam) {
            data.Ernam = request.user.id || 'SYSTEM';
        }
        if (!data.Atend) {
            data.Atend = request.user.id || 'SYSTEM';
        }
        
        // Set current date/time if not provided
        if (!data.Erdat || data.Erdat === '') {
            data.Erdat = new Date();
        }
        
        // Validate required fields
        if (!data.Fotip) {
            request.error(400, 'Tipo de FO é obrigatório');
            return;
        }
        
        if (!data.HeaderDeepToItensDeep || data.HeaderDeepToItensDeep.length === 0) {
            request.error(400, 'Pelo menos um item deve ser fornecido');
            return;
        }
        
        // Process the deep insert
        const result = await next();
        
        console.log('FO created successfully:', result);
        
        return result;
        
    } catch (error) {
        console.error('Error creating FO:', error);
        request.error(500, 'Erro ao criar FO: ' + error.message);
    }
};